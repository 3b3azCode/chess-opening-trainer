/**
 * Full-game review pipeline (algorithm version 4). Validates and replays the PGN, then analyzes
 * every POSITION of the main line with the shared full-strength Stockfish on a low-priority
 * scheduler client (live analysis and training classification always win the single worker).
 *
 * Adaptive passes:
 *   1. Scan      every position once, MultiPV 1, at `depth` (16; deep mode 20; node-capped). The score of
 *                ply k's played move IS the evaluation of the position after it, so the graph,
 *                the losses and the accuracy come from one consistent sequence.
 *   2. Verify    critical plies are searched again at `verifyDepth` (18; deep mode 24; each
 *                search node-capped, the depth it reached is recorded), both the
 *                position before and after the move: every move that loses >= 0.05 EP
 *                (inaccuracy or worse), every possible sacrifice (Brilliant candidate) and every
 *                possible Miss. A ply is classified from two evaluations of the SAME depth.
 *   3. Only-move Great candidates (the played move is the engine's best, the outcome is at
 *                stake) get a quick MultiPV 2 screen at depth 12; when the gap to the second
 *                move looks large there, it is measured with MultiPV 2 at `verifyDepth`.
 * Searches are cached per position (PositionEvalCache), so a retry after an engine failure or a
 * cancellation only searches what is missing. With several engines (review.pool.ts) every pass
 * hands its searches to whichever engine is free; the order of the results does not matter.
 *
 * Accuracy (review.accuracy.ts) uses the scan evaluations only: one depth for the whole game. Mixing
 * in the verification depth adds losses that are only the difference between two depths.
 * Classification (review.classification.ts) uses Expected Points on the curve of each player's
 * rating, read from the game's WhiteElo / BlackElo headers.
 */
import { ChessService, countLegalMoves } from '@/chess'
import type { Color, MoveRecord } from '@/chess'
import type { WhiteScore } from '@/engine/engine.types'
import { ENGINE_TIMEOUTS } from '@/engine/engine.config'
import type { EngineLike } from '@/training/engine-classifier'
import type { MoverScore } from '@/training/move-classification.types'
import { gameAccuracy } from './review.accuracy'
import { AnalyzerFailure, PositionAnalyzer, PositionEvalCache } from './review.analyzer'
import type { PositionEval, ReviewPosition } from './review.analyzer'
import { classifyReviewMove, EP_BANDS, isRecaptureOf, REVIEW_RULES } from './review.classification'
import type { ReviewMoveFacts } from './review.classification'
import { summarize } from './review.metrics'
import { CLASSIFICATION_ALGORITHM_VERSION } from './review.types'
import type { ReviewCandidate, ReviewEngineInfo, ReviewProgress, ReviewResult, ReviewSettings, ReviewedMove } from './review.types'
import { materialInvested } from './sacrifice'
import { expectedPointsFor } from './win-probability'

export const REVIEW_DEFAULTS = {
  depth: 16,
  /**
   * Node cap of one scan search: a rare position needs minutes for its last depths. A node cap
   * (not a time cap) keeps the result the same on a fast and a slow device.
   */
  scanNodes: 3_000_000,
  verifyDepth: 18,
  /** Node cap of one verification search. Depth 20 agreed no better with Chess.com (62.8 % against 62.7 %). */
  verifyNodes: 1_500_000,
  /** Kept in the saved settings: reviews saved before the node caps compare against it. */
  verifyMs: 0,
  deepDepth: 20,
  deepScanNodes: 12_000_000,
  deepVerifyDepth: 24,
  deepVerifyNodes: 6_000_000,
  multiPv: 1,
} as const

/**
 * Great candidates are screened with a cheap MultiPV 2 search at this depth; only those whose
 * gap to the second move already looks large are confirmed with MultiPV 2 at `verifyDepth`.
 * The screen only decides where to spend time: the verdict always uses the deep search.
 */
const GREAT_SCREEN_DEPTH = 12
const GREAT_SCREEN_GAP = 0.08

export class ReviewError extends Error {
  readonly code: 'cancelled' | 'engine' | 'invalid-game'
  constructor(code: 'cancelled' | 'engine' | 'invalid-game', message: string) {
    super(message)
    this.name = 'ReviewError'
    this.code = code
  }
}

export interface ReviewGame {
  readonly startFen: string
  readonly records: readonly MoveRecord[]
  readonly headers: Readonly<Record<string, string>>
}

/** Replays a PGN into the legal move list. */
export function loadReviewGame(pgn: string): ReviewGame {
  const service = new ChessService()
  const loaded = service.loadPgn(pgn)
  if (!loaded.ok) throw new ReviewError('invalid-game', loaded.error.message)
  // Review uses the MAIN line of the game; variations in the file are not analyzed.
  const main = service.getTree()
  const records: MoveRecord[] = []
  for (let node = main.nodes.get(main.rootId); node !== undefined; ) {
    const next = main.nodes.get(node.children[0] ?? '')
    if (next === undefined || next.record === null) break
    records.push(next.record)
    node = next
  }
  if (records.length === 0) throw new ReviewError('invalid-game', 'The game has no moves.')
  return { startFen: loaded.value.startFen, records, headers: loaded.value.headers }
}

/** A player's rating from the game headers (null when missing, '?' or not a real rating). */
export function ratingOf(headers: Readonly<Record<string, string>>, color: Color): number | null {
  const value = Number(headers[color === 'w' ? 'WhiteElo' : 'BlackElo'])
  return Number.isFinite(value) && value >= 100 ? value : null
}

export function moverToWhite(score: MoverScore, mover: Color): WhiteScore {
  if (score.kind === 'cp') return { kind: 'cp', cp: mover === 'w' ? score.cp : -score.cp }
  const other: Color = mover === 'w' ? 'b' : 'w'
  return score.moves >= 0
    ? { kind: 'mate', moves: score.moves, winner: mover }
    : { kind: 'mate', moves: Math.abs(score.moves), winner: other }
}

export function whiteToMover(score: WhiteScore, mover: Color): MoverScore {
  if (score.kind === 'cp') return { kind: 'cp', cp: mover === 'w' ? score.cp : -score.cp }
  return { kind: 'mate', moves: score.winner === mover ? score.moves : -score.moves }
}

export interface ReviewRunOptions {
  /**
   * The engines that search, each taking the next position as soon as it is free (see
   * review.pool.ts). One engine works too; it then searches every position in turn.
   */
  readonly clients: readonly EngineLike[]
  readonly gameKey: string
  readonly contentHash: string
  readonly settings?: Partial<Pick<ReviewSettings, 'depth' | 'verifyDepth'>> & { deep?: boolean }
  /** Position after the move is a verified book position. null = opening data unavailable. */
  readonly isBook: ((fen: string) => boolean) | null
  readonly engineInfo: () => ReviewEngineInfo
  /** Position cache shared across runs of the same engine build (retries reuse it). */
  readonly cache?: PositionEvalCache
  readonly timeoutMs?: number
  readonly onProgress?: (progress: ReviewProgress) => void
  /** Called for every ply when the scan has scored it (provisional) and again with the final verdict. */
  readonly onMove?: (move: ReviewedMove) => void
  readonly signal?: AbortSignal
}

export function resolveReviewSettings(settings: ReviewRunOptions['settings']): ReviewSettings {
  const deep = settings?.deep === true
  const depth = settings?.depth ?? (deep ? REVIEW_DEFAULTS.deepDepth : REVIEW_DEFAULTS.depth)
  const verifyDepth = Math.max(depth, settings?.verifyDepth ?? (deep ? REVIEW_DEFAULTS.deepVerifyDepth : REVIEW_DEFAULTS.verifyDepth))
  return { depth, verifyDepth, verifyMs: REVIEW_DEFAULTS.verifyMs, multiPv: REVIEW_DEFAULTS.multiPv }
}

interface PlyState {
  readonly record: MoveRecord
  readonly legalMoveCount: number
  readonly bookAfter: boolean
  readonly isRecapture: boolean
  /** MultiPV 2 score of the second-best move at the verification depth, when measured. */
  second: WhiteScore | null
  secondTopUci: string | null
}

export async function runReview(game: ReviewGame, options: ReviewRunOptions): Promise<ReviewResult> {
  const settings = resolveReviewSettings(options.settings)
  const { depth, verifyDepth } = settings
  const deepMode = options.settings?.deep === true
  const scanNodes = deepMode ? REVIEW_DEFAULTS.deepScanNodes : REVIEW_DEFAULTS.scanNodes
  const verifyNodes = deepMode ? REVIEW_DEFAULTS.deepVerifyNodes : REVIEW_DEFAULTS.verifyNodes
  const info = options.engineInfo()
  const ratings = { w: ratingOf(game.headers, 'w'), b: ratingOf(game.headers, 'b') }
  if (options.clients.length === 0) throw new ReviewError('engine', 'No engine is available for the review.')
  const cache = options.cache ?? new PositionEvalCache()
  const analyzers = options.clients.map(
    (client) => new PositionAnalyzer(client, { engineId: `${info.name}|${info.buildId}`, cache, timeoutMs: options.timeoutMs ?? ENGINE_TIMEOUTS.searchMs }),
  )
  // Every analyzer shares the cache, so any of them answers `peek`.
  const analyzer = analyzers[0] as PositionAnalyzer
  // Free analyzers, and the searches waiting for one (first come, first served).
  const idle: PositionAnalyzer[] = [...analyzers]
  const queue: ((next: PositionAnalyzer) => void)[] = []
  const acquire = (): Promise<PositionAnalyzer> => {
    const free = idle.shift()
    return free !== undefined ? Promise.resolve(free) : new Promise((resolve) => queue.push(resolve))
  }
  const release = (free: PositionAnalyzer): void => {
    const waiting = queue.shift()
    if (waiting !== undefined) waiting(free)
    else idle.push(free)
  }
  const total = game.records.length
  const positions: ReviewPosition[] = [{ startFen: game.startFen, moves: [], fen: game.startFen }]
  game.records.forEach((record, index) => {
    positions.push({ startFen: game.startFen, moves: game.records.slice(0, index + 1).map((r) => r.uci), fen: record.fenAfter })
  })
  const plies: PlyState[] = game.records.map((record, index) => ({
    record,
    legalMoveCount: countLegalMoves(record.fenBefore),
    bookAfter: options.isBook?.(record.fenAfter) ?? false,
    isRecapture: isRecaptureOf(game.records[index - 1], record),
    second: null,
    secondTopUci: null,
  }))

  const isAborted = (): boolean => options.signal?.aborted === true
  const abort = (): void => analyzers.forEach((each) => each.cancel())
  options.signal?.addEventListener('abort', abort)

  // A position two jobs need at once (the position after one move is the one before the next) is searched once.
  const inFlight = new Map<string, Promise<PositionEval>>()
  const run = (position: ReviewPosition, searchDepth: number, multiPv = 1): Promise<PositionEval> => {
    const key = PositionEvalCache.key(`${info.name}|${info.buildId}`, position, multiPv, searchDepth)
    const pending = inFlight.get(key)
    if (pending !== undefined) return pending
    const search = searchOnce(position, searchDepth, multiPv).finally(() => inFlight.delete(key))
    inFlight.set(key, search)
    return search
  }
  const searchOnce = async (position: ReviewPosition, searchDepth: number, multiPv: number): Promise<PositionEval> => {
    const nodes = searchDepth === verifyDepth && verifyDepth > depth ? verifyNodes : scanNodes
    if (isAborted()) throw new ReviewError('cancelled', 'The review was cancelled.')
    const cached = analyzer.peek(position, searchDepth, multiPv)
    if (cached !== null) return cached
    const worker = await acquire()
    try {
      if (isAborted()) throw new ReviewError('cancelled', 'The review was cancelled.')
      return await worker.evaluate(position, searchDepth, multiPv, { nodes })
    } catch (error) {
      if (error instanceof ReviewError) throw error
      if (isAborted() || (error instanceof AnalyzerFailure && error.reason === 'cancelled')) throw new ReviewError('cancelled', 'The review was cancelled.')
      const reason = error instanceof Error ? error.message : 'engine error'
      throw new ReviewError('engine', `Stockfish stopped while analyzing the game (${reason}).`)
    } finally {
      release(worker)
    }
  }
  /** Runs the jobs on the free engines at once; the first failure stops the rest. */
  const all = async (jobs: readonly (() => Promise<void>)[]): Promise<void> => {
    const results = await Promise.allSettled(jobs.map((job) => job()))
    const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')
    if (failed !== undefined) {
      abort()
      throw failed.reason
    }
  }

  /** The pair of evaluations (same depth) for ply index i: before = position i, after = i + 1. */
  const pairOf = (i: number): { before: PositionEval; after: PositionEval; depth: number } | null => {
    for (const d of verifyDepth > depth ? [verifyDepth, depth] : [depth]) {
      const before = analyzer.peek(positions[i] as ReviewPosition, d)
      const after = analyzer.peek(positions[i + 1] as ReviewPosition, d)
      if (before !== null && after !== null) return { before, after, depth: d }
    }
    return null
  }
  /** Deepest MultiPV 1 evaluation of one position (for the graph). */
  const evalOf = (k: number): PositionEval | null =>
    analyzer.peek(positions[k] as ReviewPosition, verifyDepth) ?? analyzer.peek(positions[k] as ReviewPosition, depth)

  const losses: (number | null)[] = Array.from({ length: total }, () => null)
  const buildMove = (i: number): ReviewedMove => {
    const ply = plies[i] as PlyState
    const { record } = ply
    const pair = pairOf(i)
    const before2 = i >= 1 ? evalOf(i - 1) : null
    const facts: ReviewMoveFacts = {
      mover: record.color,
      rating: ratings[record.color],
      uci: record.uci,
      fenBefore: record.fenBefore,
      legalMoveCount: ply.legalMoveCount,
      bookAfter: ply.bookAfter,
      best: pair?.before.score ?? null,
      bestUci: pair?.before.lines[0]?.uci ?? null,
      played: pair?.after.score ?? null,
      second: ply.secondTopUci === record.uci ? ply.second : null,
      previousOpponentLoss: i >= 1 ? (losses[i - 1] ?? null) : null,
      beforeOpponentMove: before2?.score ?? null,
      isRecapture: ply.isRecapture,
    }
    const verdict = classifyReviewMove(facts)
    losses[i] = verdict.epLoss
    const bestLine = pair?.before.lines[0]
    const candidates: ReviewCandidate[] = (pair?.before.lines ?? []).map((line) => ({ uci: line.uci, san: line.san, score: line.score }))
    return {
      ply: i + 1,
      color: record.color,
      san: record.san,
      uci: record.uci,
      from: record.from,
      to: record.to,
      moveNumber: record.moveNumber,
      fenBefore: record.fenBefore,
      fenAfter: record.fenAfter,
      category: verdict.category,
      reason: verdict.reason,
      unclassifiedReason: pair === null ? 'no-baseline' : null,
      evalBefore: pair?.before.score ?? null,
      evalAfter: pair?.after.score ?? null,
      epLoss: verdict.epLoss,
      cpLoss: pair === null ? null : cpLossOf(pair.before.score, pair.after.score, record.color),
      accuracy: null,
      bestUci: bestLine?.uci ?? null,
      bestSan: bestLine?.san ?? null,
      bestLineSan: bestLine?.pvSan ?? [],
      // The engine's continuation after the played move = best line of the position after it.
      playedLineSan: pair?.after.lines[0]?.pvSan ?? [],
      candidates,
      forced: ply.legalMoveCount <= 1,
      isBook: ply.bookAfter,
      // Depth actually reached (a time-capped verification can stop below verifyDepth).
      depth: pair === null ? 0 : Math.min(pair.before.depth, pair.after.depth),
    }
  }

  try {
    // ------------------------------------------------------------ pass 1: scan
    // Positions are handed out in game order. Plies are shown in order (the move list cannot have
    // gaps): each one as soon as it and every ply before it have both of their positions.
    const scanned = new Set<number>()
    let shown = 0
    options.onProgress?.({ stage: 'scan', completed: 0, total, currentPly: 1, currentSan: game.records[0]?.san ?? null, depth })
    await all(
      positions.map((position, k) => async () => {
        await run(position, depth)
        scanned.add(k)
        while (shown < total && scanned.has(shown) && scanned.has(shown + 1)) {
          options.onMove?.(buildMove(shown))
          shown += 1
        }
        const next = positions.findIndex((_, j) => !scanned.has(j))
        options.onProgress?.({
          stage: 'scan',
          completed: Math.max(0, scanned.size - 1),
          total,
          currentPly: next < 1 ? null : next,
          currentSan: next < 1 ? null : (game.records[next - 1]?.san ?? null),
          depth,
        })
      }),
    )

    // ------------------------------------------------------------ pass 2 + 3: verification
    const verify = new Set<number>()
    const great = new Set<number>()
    for (let i = 0; i < total; i += 1) {
      const move = buildMove(i)
      const ply = plies[i] as PlyState
      if (move.evalBefore === null || move.evalAfter === null || move.forced) continue
      const loss = move.epLoss ?? 0
      const epBefore = expectedPointsFor(move.evalBefore, ply.record.color, ratings[ply.record.color])
      const epAfter = expectedPointsFor(move.evalAfter, ply.record.color, ratings[ply.record.color])
      const sacrifice = !ply.bookAfter && loss <= EP_BANDS.good && epBefore <= REVIEW_RULES.brilliantMaxBefore + 0.05 && materialInvested(ply.record.fenBefore, ply.record.uci) >= REVIEW_RULES.brilliantMinInvested
      const punishes = (losses[i - 1] ?? 0) >= REVIEW_RULES.missMinOpponentLoss
      const missChance = punishes && loss >= EP_BANDS.good
      if ((!ply.bookAfter && loss >= EP_BANDS.good) || sacrifice || missChance) verify.add(i)
      if (move.bestUci === ply.record.uci && !ply.bookAfter && !ply.isRecapture && epAfter >= REVIEW_RULES.greatMinAfter && (epBefore <= 0.97 || punishes)) great.add(i)
    }
    const jobs = verify.size + great.size
    let done = 0
    const step = (i: number): void => {
      options.onProgress?.({ stage: 'verify', completed: done, total: jobs, currentPly: i + 1, currentSan: game.records[i]?.san ?? null, depth: verifyDepth })
    }
    if (verifyDepth > depth) {
      await all(
        [...verify].map((i) => async () => {
          step(i)
          await Promise.all([run(positions[i] as ReviewPosition, verifyDepth), run(positions[i + 1] as ReviewPosition, verifyDepth)])
          done += 1
          options.onMove?.(buildMove(i))
        }),
      )
    } else done += verify.size
    await all([...great].map((i) => async () => {
      step(i)
      const ply = plies[i] as PlyState
      const scan = await run(positions[i] as ReviewPosition, Math.min(depth, GREAT_SCREEN_DEPTH), 2)
      const scanSecond = scan.lines[1]
      if (scanSecond !== undefined && scan.lines[0]?.uci === ply.record.uci) {
        const scanGap = expectedPointsFor(scan.score, ply.record.color, ratings[ply.record.color]) - expectedPointsFor(scanSecond.score, ply.record.color, ratings[ply.record.color])
        if (scanGap >= GREAT_SCREEN_GAP) {
          const deep = await run(positions[i] as ReviewPosition, verifyDepth, 2)
          const second = deep.lines[1]
          if (second !== undefined) {
            ply.second = second.score
            ply.secondTopUci = deep.lines[0]?.uci ?? null
          }
        }
      }
      done += 1
    }))
    options.onProgress?.({ stage: 'verify', completed: jobs, total: jobs, currentPly: null, currentSan: null, depth: verifyDepth })
  } finally {
    options.signal?.removeEventListener('abort', abort)
    analyzers.forEach((each) => each.dispose())
  }

  // ------------------------------------------------------------ final verdicts and accuracy
  const evals: (WhiteScore | null)[] = positions.map((_, k) => evalOf(k)?.score ?? null)
  const accuracy = gameAccuracy(
    positions.map((position) => analyzer.peek(position, depth)?.score ?? null),
    game.records[0]?.color ?? 'w',
  )
  const moves: ReviewedMove[] = []
  for (let i = 0; i < total; i += 1) {
    const move = { ...buildMove(i), accuracy: accuracy.moves[i] ?? null }
    moves.push(move)
    options.onMove?.(move)
  }
  return {
    gameKey: options.gameKey,
    contentHash: options.contentHash,
    engine: info,
    settings,
    algorithmVersion: CLASSIFICATION_ALGORITHM_VERSION,
    createdAt: Date.now(),
    moves,
    evals,
    summary: summarize(moves, { bookSupported: options.isBook !== null, accuracy: { w: accuracy.w, b: accuracy.b } }),
  }
}

/** Centipawn loss for display (mover view, ±1000 clamp); null when a forced mate is involved. */
function cpLossOf(before: WhiteScore, after: WhiteScore, mover: Color): number | null {
  if (before.kind !== 'cp' || after.kind !== 'cp') return null
  const sign = mover === 'w' ? 1 : -1
  const clamp = (cp: number): number => Math.max(-1000, Math.min(1000, cp))
  return Math.max(0, clamp(before.cp * sign) - clamp(after.cp * sign))
}
