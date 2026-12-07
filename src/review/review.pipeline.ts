/**
 * Full-game review pipeline: validates and replays the PGN, then analyzes EVERY ply (both
 * players) with the shared full-strength Stockfish through a low-priority scheduler client, so
 * live analysis and training classification always win the single worker.
 *
 * Per ply (EngineMoveClassifier): one MultiPV baseline search of the position before the move,
 * plus a root-restricted `searchmoves` search when the played move is not among the engine's
 * lines. Progress counts a ply only after all of its searches are complete. Completed plies
 * survive a failure and are reused when the review is retried (`existing`).
 */
import { ChessService, countLegalMoves } from '@/chess'
import type { Color, MoveRecord } from '@/chess'
import type { EngineClient } from '@/engine/engine.scheduler'
import type { WhiteScore } from '@/engine/engine.types'
import { CLASSIFIER_DEFAULTS, EngineMoveClassifier } from '@/training/engine-classifier'
import type { EngineClassification, MoverScore } from '@/training/move-classification.types'
import { classifyReviewMove } from './review.classification'
import { summarize } from './review.metrics'
import type { AccuracySample } from './review.metrics'
import { CLASSIFICATION_ALGORITHM_VERSION } from './review.types'
import type { ReviewCandidate, ReviewEngineInfo, ReviewProgress, ReviewResult, ReviewSettings, ReviewedMove } from './review.types'

export const REVIEW_DEFAULTS = { depth: 14, deepDepth: 22, multiPv: 3 } as const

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

export function moverToWhite(score: MoverScore, mover: Color): WhiteScore {
  if (score.kind === 'cp') return { kind: 'cp', cp: mover === 'w' ? score.cp : -score.cp }
  const other: Color = mover === 'w' ? 'b' : 'w'
  return score.moves >= 0
    ? { kind: 'mate', moves: score.moves, winner: mover }
    : { kind: 'mate', moves: Math.abs(score.moves), winner: other }
}

export interface ReviewRunOptions {
  readonly client: EngineClient
  readonly gameKey: string
  readonly contentHash: string
  readonly settings?: Partial<ReviewSettings> & { deep?: boolean }
  /** Position after the move is a verified book position. null = opening data unavailable. */
  readonly isBook: ((fen: string) => boolean) | null
  readonly engineInfo: () => ReviewEngineInfo
  /** Plies analyzed by an earlier (interrupted) run with the same settings. */
  readonly existing?: readonly (ReviewedMove | null)[]
  readonly onProgress?: (progress: ReviewProgress) => void
  readonly onMove?: (move: ReviewedMove) => void
  readonly signal?: AbortSignal
}

function classifyOne(classifier: EngineMoveClassifier, job: Parameters<EngineMoveClassifier['classify']>[0]): Promise<EngineClassification> {
  return new Promise((resolve) => classifier.classify(job, resolve))
}

export async function runReview(game: ReviewGame, options: ReviewRunOptions): Promise<ReviewResult> {
  const depth = options.settings?.deep === true ? REVIEW_DEFAULTS.deepDepth : (options.settings?.depth ?? REVIEW_DEFAULTS.depth)
  const multiPv = options.settings?.multiPv ?? REVIEW_DEFAULTS.multiPv
  const classifier = new EngineMoveClassifier(options.client, {
    depth,
    deepDepth: depth,
    multiPv,
    timeoutMs: CLASSIFIER_DEFAULTS.timeoutMs,
    cacheSize: 4,
  })
  const total = game.records.length
  const moves: ReviewedMove[] = []
  const samples = new Map<number, AccuracySample>()
  let previousLoss: number | null = null
  const history: string[] = []

  const isAborted = (): boolean => options.signal?.aborted === true
  const abort = (): void => {
    classifier.cancelAll()
    options.client.cancel()
  }
  options.signal?.addEventListener('abort', abort)
  try {
    for (let index = 0; index < total; index += 1) {
      if (isAborted()) throw new ReviewError('cancelled', 'The review was cancelled.')
      const record = game.records[index] as MoveRecord
      const ply = index + 1
      const reused = options.existing?.[index] ?? null
      if (reused !== null) {
        moves.push(reused)
        history.push(record.uci)
        previousLoss = reused.cpLoss
        rememberSample(samples, reused, undefined)
        options.onProgress?.({ completed: ply, total, currentPly: null, currentSan: null, depth })
        continue
      }
      options.onProgress?.({ completed: index, total, currentPly: ply, currentSan: record.san, depth })
      const engine = await classifyOne(classifier, {
        position: { startFen: game.startFen, history: [...history], fen: record.fenBefore },
        uci: record.uci,
        fenAfter: record.fenAfter,
      })
      if (isAborted() || (engine.status === 'unclassified' && engine.reason === 'cancelled')) {
        throw new ReviewError('cancelled', 'The review was cancelled.')
      }
      if (engine.status === 'unclassified' && (engine.reason === 'engine-error' || engine.reason === 'timeout')) {
        throw new ReviewError('engine', `Stockfish stopped while analyzing move ${ply} (${record.san}).`)
      }
      const legalMoveCount = countLegalMoves(record.fenBefore)
      const verdict = classifyReviewMove({
        engine,
        fenBefore: record.fenBefore,
        uci: record.uci,
        legalMoveCount,
        bookAfter: options.isBook?.(record.fenAfter) ?? false,
        previousOpponentLoss: previousLoss,
      })
      const evidence = engine.evidence
      const candidates: ReviewCandidate[] = (evidence?.candidates ?? []).map((candidate) => ({
        uci: candidate.uci,
        san: candidate.san,
        score: moverToWhite(candidate.score, record.color),
      }))
      const move: ReviewedMove = {
        ply,
        color: record.color,
        san: record.san,
        uci: record.uci,
        from: record.from,
        to: record.to,
        moveNumber: record.moveNumber,
        fenBefore: record.fenBefore,
        fenAfter: record.fenAfter,
        category: verdict.category,
        engineQuality: engine.quality,
        reason: verdict.reason,
        unclassifiedReason: engine.status === 'unclassified' ? engine.reason : null,
        evalBefore: evidence === null ? null : moverToWhite(evidence.baseline, record.color),
        evalAfter: evidence === null ? null : moverToWhite(evidence.played, record.color),
        cpLoss: evidence?.cpLoss ?? null,
        bestUci: evidence?.bestMoveUci ?? null,
        bestSan: evidence?.bestMoveSan ?? null,
        bestLineSan: evidence?.bestLineSan ?? [],
        playedLineSan: evidence?.playedLineSan ?? [],
        candidates,
        forced: legalMoveCount <= 1,
        isBook: options.isBook?.(record.fenAfter) ?? false,
        depth: evidence?.baselineDepth ?? 0,
      }
      moves.push(move)
      rememberSample(samples, move, evidence ?? undefined)
      previousLoss = previousLossOf(evidence)
      history.push(record.uci)
      options.onMove?.(move)
      options.onProgress?.({ completed: ply, total, currentPly: null, currentSan: null, depth })
    }
  } finally {
    options.signal?.removeEventListener('abort', abort)
    classifier.dispose()
  }

  const evals: (WhiteScore | null)[] = [moves[0]?.evalBefore ?? null]
  for (let k = 1; k <= total; k += 1) {
    const next = moves[k]
    evals.push(next !== undefined ? next.evalBefore : (moves[k - 1]?.evalAfter ?? null))
  }
  return {
    gameKey: options.gameKey,
    contentHash: options.contentHash,
    engine: options.engineInfo(),
    settings: { depth, multiPv },
    algorithmVersion: CLASSIFICATION_ALGORITHM_VERSION,
    createdAt: Date.now(),
    moves,
    evals,
    summary: summarize(moves, { bookSupported: options.isBook !== null, samples }),
  }
}

function previousLossOf(evidence: EngineClassification['evidence']): number | null {
  if (evidence === null) return null
  if (evidence.mateTransition === 'mate-allowed' || evidence.mateTransition === 'mate-reversed') return 1000
  return evidence.cpLoss
}

function rememberSample(samples: Map<number, AccuracySample>, move: ReviewedMove, evidence: EngineClassification['evidence'] | undefined): void {
  if (evidence !== undefined && evidence !== null) {
    samples.set(move.ply, { best: evidence.baseline, played: evidence.played })
    return
  }
  // Resumed ply: rebuild the mover-view scores from the stored White-view evaluations.
  if (move.evalBefore === null || move.evalAfter === null) return
  samples.set(move.ply, { best: whiteToMover(move.evalBefore, move.color), played: whiteToMover(move.evalAfter, move.color) })
}

export function whiteToMover(score: WhiteScore, mover: Color): MoverScore {
  if (score.kind === 'cp') return { kind: 'cp', cp: mover === 'w' ? score.cp : -score.cp }
  return { kind: 'mate', moves: score.winner === mover ? score.moves : -score.moves }
}
