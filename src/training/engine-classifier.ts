/**
 * Asynchronous engine move classification on top of the shared EngineService.
 *
 * - Uses the app's single engine worker through an explicit lease (see engine.store `lease`);
 *   it never creates a worker of its own.
 * - Jobs run one at a time (the engine runs one search at a time). Each job:
 *     baseline search of the position before the move (MultiPV, depth D) → if the played move is
 *     one of the baseline lines, its score is used; otherwise a root-restricted search
 *     `searchmoves <move>` at the depth the baseline actually reached → classifyEngineMove().
 * - Baselines are cached (bounded) by start FEN + move history + depth; `prefetch` analyses the
 *   position the user is thinking about in the background, so the result is often ready when
 *   the move arrives. Prefetched results are never shown.
 * - `cancelAll` (restart / leave / new session) bumps a generation: queued jobs are skipped,
 *   the running search is cancelled, and late results are dropped. Callers additionally check
 *   their own session and attempt ids.
 * - When the engine fails or times out, the job resolves as "unclassified" with a reason:
 *   nothing is ever invented.
 */
import { Chess } from 'chess.js'
import { countLegalMoves, uciToSan } from '@/chess'
import { positionKey } from '@/engine/engine.service'
import type { EngineEvent } from '@/engine/engine.service'
import type { AnalysisResult, EngineState, SearchRequest } from '@/engine/engine.types'
import { classifyEngineMove, toMoverScore } from './move-classification.service'
import type { ClassificationThresholds } from './move-classification.service'
import { CLASSIFICATION_THRESHOLDS } from './move-classification.service'
import type { EngineClassification, MoverScore, UnclassifiedReason } from './move-classification.types'

/** The subset of EngineService the classifier needs (mockable in tests). */
export interface EngineLike {
  analyze(request: SearchRequest): number
  cancel(): void
  subscribe(listener: (event: EngineEvent) => void): () => void
  getState(): EngineState
}

export interface PositionRef {
  readonly startFen: string
  /** UCI moves from startFen to the position. */
  readonly history: readonly string[]
  /** FEN of the position. */
  readonly fen: string
}

export interface ClassificationJob {
  readonly position: PositionRef
  readonly uci: string
  /** FEN after the move (terminal detection). */
  readonly fenAfter: string
  /** Search deeper (unexpected moves). */
  readonly deep?: boolean
}

export type ClassificationCallback = (result: EngineClassification) => void

/** Port used by TrainingSession (implemented by EngineMoveClassifier, mockable). */
export interface MoveClassifierPort {
  classify(job: ClassificationJob, onResult: ClassificationCallback): void
  prefetch(position: PositionRef): void
  cancelAll(): void
}

export interface EngineClassifierOptions {
  readonly depth?: number
  readonly deepDepth?: number
  readonly multiPv?: number
  /** Per-search timeout (ms); the first search also includes loading the engine. */
  readonly timeoutMs?: number
  readonly cacheSize?: number
  readonly thresholds?: ClassificationThresholds
}

export const CLASSIFIER_DEFAULTS = { depth: 14, deepDepth: 18, multiPv: 3, timeoutMs: 120_000, cacheSize: 64 } as const

class ClassifierFailure extends Error {
  readonly reason: UnclassifiedReason
  constructor(reason: UnclassifiedReason, message: string = reason) {
    super(message)
    this.reason = reason
  }
}

interface Waiting {
  readonly searchId: number
  readonly prefetch: boolean
  readonly resolve: (result: AnalysisResult) => void
  readonly reject: (error: ClassifierFailure) => void
  readonly timer: ReturnType<typeof setTimeout>
}

interface Task {
  readonly generation: number
  readonly run: () => Promise<void>
}

export class EngineMoveClassifier implements MoveClassifierPort {
  private readonly engine: EngineLike
  private readonly options: Required<Omit<EngineClassifierOptions, 'thresholds'>> & { thresholds: ClassificationThresholds }
  private readonly cache = new Map<string, AnalysisResult>()
  private readonly unsubscribe: () => void
  private generation = 0
  private waiting: Waiting | null = null
  private queue: Task[] = []
  private running = false
  private prefetchKey: string | null = null
  private disposed = false

  constructor(engine: EngineLike, options: EngineClassifierOptions = {}) {
    this.engine = engine
    this.options = {
      depth: options.depth ?? CLASSIFIER_DEFAULTS.depth,
      deepDepth: options.deepDepth ?? CLASSIFIER_DEFAULTS.deepDepth,
      multiPv: options.multiPv ?? CLASSIFIER_DEFAULTS.multiPv,
      timeoutMs: options.timeoutMs ?? CLASSIFIER_DEFAULTS.timeoutMs,
      cacheSize: options.cacheSize ?? CLASSIFIER_DEFAULTS.cacheSize,
      thresholds: options.thresholds ?? CLASSIFICATION_THRESHOLDS,
    }
    this.unsubscribe = engine.subscribe((event) => this.onEngineEvent(event))
  }

  classify(job: ClassificationJob, onResult: ClassificationCallback): void {
    if (this.disposed) return
    const generation = this.generation
    // A real job always takes precedence over a background prefetch of another position.
    if (this.prefetchKey !== null && this.prefetchKey !== this.baselineKey(job.position, this.depthFor(job))) {
      this.queue = this.queue.filter((task) => task.generation !== -1)
      const waiting = this.waiting
      if (waiting !== null && waiting.prefetch) {
        this.waiting = null
        clearTimeout(waiting.timer)
        this.engine.cancel()
        waiting.reject(new ClassifierFailure('cancelled'))
      }
    }
    this.enqueue({
      generation,
      run: async () => {
        try {
          const result = await this.runJob(job, generation)
          if (generation === this.generation) onResult(result)
        } catch (error) {
          if (generation !== this.generation) return
          const reason = error instanceof ClassifierFailure ? error.reason : 'engine-error'
          onResult({ status: 'unclassified', quality: null, evidence: null, reason })
        }
      },
    })
  }

  prefetch(position: PositionRef): void {
    if (this.disposed || countLegalMoves(position.fen) === 0) return
    const depth = this.options.depth
    const key = this.baselineKey(position, depth)
    if (this.cache.has(key) || this.running || this.queue.length > 0) return
    const generation = this.generation
    this.prefetchKey = key
    this.enqueue({
      generation: -1,
      run: async () => {
        try {
          if (generation !== this.generation) return
          await this.baseline(position, depth, generation, true)
        } catch {
          // Background work: failures are reported by the real job, if any.
        } finally {
          if (this.prefetchKey === key) this.prefetchKey = null
        }
      },
    })
  }

  cancelAll(): void {
    this.generation += 1
    this.queue = []
    this.prefetchKey = null
    if (this.waiting !== null) {
      const waiting = this.waiting
      this.waiting = null
      clearTimeout(waiting.timer)
      this.engine.cancel()
      waiting.reject(new ClassifierFailure('cancelled'))
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.cancelAll()
    this.disposed = true
    this.unsubscribe()
  }

  // ---------------------------------------------------------------- internals

  private depthFor(job: ClassificationJob): number {
    return job.deep === true ? this.options.deepDepth : this.options.depth
  }

  private baselineKey(position: PositionRef, depth: number): string {
    return `${positionKey({ startFen: position.startFen, moves: position.history })}|d${depth}|pv${this.options.multiPv}`
  }

  private enqueue(task: Task): void {
    this.queue.push(task)
    void this.drain()
  }

  private async drain(): Promise<void> {
    if (this.running) return
    this.running = true
    try {
      while (this.queue.length > 0 && !this.disposed) {
        const task = this.queue.shift()!
        // Prefetch tasks carry generation -1 and check their own generation inside.
        if (task.generation !== -1 && task.generation !== this.generation) continue
        await task.run()
      }
    } finally {
      this.running = false
    }
  }

  private async runJob(job: ClassificationJob, generation: number): Promise<EngineClassification> {
    const status = this.engine.getState().status
    if (status === 'error' || status === 'disposed') throw new ClassifierFailure('engine-error')
    const settings = { depth: this.depthFor(job), multiPv: this.options.multiPv }
    const baseline = await this.baseline(job.position, settings.depth, generation)
    const best = baseline.lines[0]
    if (best === undefined) throw new ClassifierFailure('no-baseline')
    const bestUci = best.pvUci[0] ?? baseline.bestMove
    const baselineScore = toMoverScore(best.rawScore)

    let played: MoverScore
    let playedDepth = baseline.depth
    let playedLineSan: readonly string[] = []
    let method: 'baseline-line' | 'searchmoves' | 'terminal'
    let complete = baseline.complete

    const terminal = terminalScore(job.fenAfter)
    const listed = baseline.lines.find((line) => line.pvUci[0] === job.uci)
    if (terminal !== null) {
      played = terminal
      method = 'terminal'
    } else if (listed !== undefined) {
      played = toMoverScore(listed.rawScore)
      playedLineSan = listed.pvSan.slice(1)
      method = 'baseline-line'
    } else {
      const restricted = await this.search(
        {
          position: { startFen: job.position.startFen, moves: job.position.history, fen: job.position.fen, legalMoveCount: countLegalMoves(job.position.fen) },
          limits: { depth: Math.max(1, baseline.depth) },
          multiPv: 1,
          searchMoves: [job.uci],
        },
        generation,
      )
      const line = restricted.lines[0]
      if (line === undefined || line.pvUci[0] !== job.uci) throw new ClassifierFailure('inconsistent')
      played = toMoverScore(line.rawScore)
      playedDepth = restricted.depth
      playedLineSan = line.pvSan.slice(1)
      method = 'searchmoves'
      complete = complete && restricted.complete
    }

    const verdict = classifyEngineMove(
      { playedUci: job.uci, bestUci, baseline: baselineScore, played, baselineDepth: baseline.depth, playedDepth, complete },
      this.options.thresholds,
    )
    const bestSan = bestUci === null ? null : sanOf(job.position.fen, bestUci)
    return {
      status: verdict.status,
      quality: verdict.quality,
      reason: verdict.reason,
      evidence: {
        engineName: baseline.engineName,
        buildId: baseline.buildId,
        settings,
        baselineDepth: baseline.depth,
        playedDepth,
        baseline: baselineScore,
        played,
        bestMoveUci: bestUci,
        bestMoveSan: bestSan,
        bestLineSan: best.pvSan,
        playedLineSan,
        cpLoss: verdict.cpLoss,
        mateTransition: verdict.mateTransition,
        candidates: baseline.lines.flatMap((line) => {
          const uci = line.pvUci[0]
          return uci === undefined ? [] : [{ uci, san: line.pvSan[0] ?? null, score: toMoverScore(line.rawScore) }]
        }),
        method,
      },
    }
  }

  private async baseline(position: PositionRef, depth: number, generation: number, prefetch = false): Promise<AnalysisResult> {
    const key = this.baselineKey(position, depth)
    const cached = this.cache.get(key)
    if (cached !== undefined) return cached
    const result = await this.search(
      {
        position: { startFen: position.startFen, moves: position.history, fen: position.fen, legalMoveCount: countLegalMoves(position.fen) },
        limits: { depth },
        multiPv: this.options.multiPv,
      },
      generation,
      prefetch,
    )
    if (result.complete && result.lines.length > 0) {
      this.cache.delete(key)
      this.cache.set(key, result)
      while (this.cache.size > this.options.cacheSize) {
        const oldest = this.cache.keys().next().value
        if (oldest === undefined) break
        this.cache.delete(oldest)
      }
    }
    return result
  }

  private search(request: SearchRequest, generation: number, prefetch = false): Promise<AnalysisResult> {
    if (generation !== this.generation) return Promise.reject(new ClassifierFailure('cancelled'))
    return new Promise<AnalysisResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.waiting?.timer === timer) {
          this.waiting = null
          this.engine.cancel()
          reject(new ClassifierFailure('timeout'))
        }
      }, this.options.timeoutMs)
      // Positions searched here always have legal moves, so the service never answers synchronously.
      const searchId = this.engine.analyze(request)
      this.waiting = { searchId, prefetch, resolve, reject, timer }
    })
  }

  private onEngineEvent(event: EngineEvent): void {
    const waiting = this.waiting
    if (waiting === null) return
    if (event.type === 'state') {
      if (event.state.status === 'error' || event.state.status === 'disposed') {
        this.waiting = null
        clearTimeout(waiting.timer)
        waiting.reject(new ClassifierFailure('engine-error', event.state.error?.message ?? 'engine error'))
      }
      return
    }
    const { result } = event
    if (!result.complete || result.searchId !== waiting.searchId) return
    this.waiting = null
    clearTimeout(waiting.timer)
    waiting.resolve(result)
  }
}

/** Exact score of a game-over position after the move (mover's view), from the rules. */
function terminalScore(fenAfter: string): MoverScore | null {
  if (countLegalMoves(fenAfter) > 0) return null
  // No legal moves for the side to move: checkmate when in check (the mover won), else stalemate.
  return isInCheck(fenAfter) ? { kind: 'mate', moves: 0 } : { kind: 'cp', cp: 0 }
}

function isInCheck(fen: string): boolean {
  try {
    return new Chess(fen).inCheck()
  } catch {
    return false
  }
}

function sanOf(fen: string, uci: string): string | null {
  const result = uciToSan(fen, uci)
  return result.ok ? result.value : null
}
