/**
 * Full-game review pipeline (algorithm version 4). Validates and replays the PGN, then analyzes
 * every POSITION of the main line with the shared full-strength Stockfish on a low-priority
 * scheduler client (live analysis and training classification always win the single worker).
 *
 * Adaptive passes:
 *   1. Scan      every position once, MultiPV 1, at `depth` (16; deep mode 20; at most 6 s / 20 s). The score of
 *                ply k's played move IS the evaluation of the position after it, so the graph,
 *                the losses and the accuracy come from one consistent sequence.
 *   2. Verify    critical plies are searched again at `verifyDepth` (18; deep mode 24; each
 *                search capped at 3 s / 10 s, the depth it reached is recorded), both the
 *                position before and after the move: every move that loses >= 0.05 EP
 *                (inaccuracy or worse), every possible sacrifice (Brilliant candidate) and every
 *                possible Miss. A ply is classified from two evaluations of the SAME depth.
 *   3. Only-move Great candidates (the played move is the engine's best, the outcome is at
 *                stake) get a quick MultiPV 2 screen at depth 12; when the gap to the second
 *                move looks large there, it is measured with MultiPV 2 at `verifyDepth`.
 * Searches are cached per position (PositionEvalCache), so a retry after an engine failure or a
 * cancellation only searches what is missing.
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
  /** Time cap of one scan search (ms): a rare position needs minutes for its last depths. */
  scanMs: 6000,
  verifyDepth: 18,
  /** Time cap of one verification search (ms): depth 18 or 3 s, whichever comes first. Depth 20 agreed no better with Chess.com (62.8 % against 62.7 %). */
  verifyMs: 3000,
  deepDepth: 20,
  deepScanMs: 20_000,
  deepVerifyDepth: 24,
  deepVerifyMs: 10_000,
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
  readonly client: EngineLike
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
  return { depth, verifyDepth, verifyMs: deep ? REVIEW_DEFAULTS.deepVerifyMs : REVIEW_DEFAULTS.verifyMs, multiPv: REVIEW_DEFAULTS.multiPv }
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
  const { depth, verifyDepth, verifyMs } = settings
  const scanMs = options.settings?.deep === true ? REVIEW_DEFAULTS.deepScanMs : REVIEW_DEFAULTS.scanMs
  const info = options.engineInfo()
  const ratings = { w: ratingOf(game.headers, 'w'), b: ratingOf(game.headers, 'b') }
  const analyzer = new PositionAnalyzer(options.client, {
    engineId: `${info.name}|${info.buildId}`,
    cache: options.cache ?? new PositionEvalCache(),
    timeoutMs: options.timeoutMs ?? ENGINE_TIMEOUTS.searchMs,
  })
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
  const abort = (): void => analyzer.cancel()
  options.signal?.addEventListener('abort', abort)

  const run = async (position: ReviewPosition, searchDepth: number, multiPv = 1): Promise<PositionEval> => {
    const cap = searchDepth === verifyDepth && verifyDepth > depth ? verifyMs : scanMs
    if (isAborted()) throw new ReviewError('cancelled', 'The review was cancelled.')
    try {
      return await analyzer.evaluate(position, searchDepth, multiPv, cap)
    } catch (error) {
      if (isAborted() || (error instanceof AnalyzerFailure && error.reason === 'cancelled')) throw new ReviewError('cancelled', 'The review was cancelled.')
      const reason = error instanceof Error ? error.message : 'engine error'
      throw new ReviewError('engine', `Stockfish stopped while analyzing the game (${reason}).`)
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
    for (let k = 0; k <= total; k += 1) {
      const record = game.records[k - 1]
      options.onProgress?.({ stage: 'scan', completed: Math.max(0, k - 1), total, currentPly: k === 0 ? 1 : k, currentSan: (record ?? game.records[0])?.san ?? null, depth })
      await run(positions[k] as ReviewPosition, depth)
      if (k >= 1) {
        options.onMove?.(buildMove(k - 1))
        options.onProgress?.({ stage: 'scan', completed: k, total, currentPly: null, currentSan: null, depth })
      }
    }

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
      for (const i of verify) {
        step(i)
        await run(positions[i] as ReviewPosition, verifyDepth)
        await run(positions[i + 1] as ReviewPosition, verifyDepth)
        done += 1
        options.onMove?.(buildMove(i))
      }
    } else done += verify.size
    for (const i of great) {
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
    }
    options.onProgress?.({ stage: 'verify', completed: jobs, total: jobs, currentPly: null, currentSan: null, depth: verifyDepth })
  } finally {
    options.signal?.removeEventListener('abort', abort)
    analyzer.dispose()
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
