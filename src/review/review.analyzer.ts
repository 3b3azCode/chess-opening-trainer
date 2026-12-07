/**
 * Position analyzer for Game Review: one Stockfish evaluation per POSITION (not per move), with a
 * cache that survives retries.
 *
 * Why positions: the score of the move played at ply k is exactly the evaluation of the position
 * after it, which is also the "best" score of ply k+1. Scoring each position once makes the eval
 * graph, the move losses and the accuracy one consistent sequence. The older per-move design ran
 * a separate `searchmoves` search for the played move, so the same position could get two
 * different scores (and two different depths).
 *
 * - Searches always run at full strength: no `limitElo` is ever set here (the Play vs Computer
 *   strength limit is per search and switched off for every search without it).
 * - MultiPV 1 by default (Stockfish docs: MultiPV > 1 weakens the quality of the best move at a
 *   given depth). MultiPV 2 is requested only to measure the gap to the second-best move.
 * - Game-over positions are scored from the rules (checkmate / stalemate), never searched.
 * - Cache key: engine identity + exact position (start FEN + move history, so repetition and
 *   50-move state are part of it) + MultiPV. An entry answers any request of the same or a
 *   lower depth. Bounded LRU.
 * - Stale protection: every search waits for the result with ITS OWN search id; `cancel()` bumps
 *   a generation so late answers are dropped.
 */
import { Chess } from 'chess.js'
import { countLegalMoves } from '@/chess'
import type { Color } from '@/chess'
import type { EngineEvent } from '@/engine/engine.service'
import { positionKey } from '@/engine/engine.service'
import type { AnalysisResult, SearchRequest, WhiteScore } from '@/engine/engine.types'
import type { EngineLike } from '@/training/engine-classifier'

export interface ReviewPosition {
  readonly startFen: string
  /** UCI moves from startFen to this position. */
  readonly moves: readonly string[]
  readonly fen: string
}

export interface EvalLine {
  readonly uci: string
  readonly san: string | null
  readonly score: WhiteScore
  readonly pvSan: readonly string[]
}

export interface PositionEval {
  /** White-view score of the position (best play for the side to move). */
  readonly score: WhiteScore
  /** Engine's lines, best first (1 or 2 entries); empty for game-over positions. */
  readonly lines: readonly EvalLine[]
  /** Depth reached; for terminal positions the requested depth (exact by the rules). */
  readonly depth: number
  /** Depth that was requested (the cache answers requests up to this depth). */
  readonly requestedDepth: number
  readonly terminal: boolean
}

export class AnalyzerFailure extends Error {
  readonly reason: 'cancelled' | 'engine-error' | 'timeout' | 'no-result'
  constructor(reason: 'cancelled' | 'engine-error' | 'timeout' | 'no-result', message: string = reason) {
    super(message)
    this.reason = reason
  }
}

/** Bounded LRU of position evaluations; share one per engine build across review runs. */
export class PositionEvalCache {
  private readonly map = new Map<string, PositionEval>()
  constructor(readonly maxEntries = 4000) {}

  static key(engineId: string, position: Pick<ReviewPosition, 'startFen' | 'moves'>, multiPv: number): string {
    return `${engineId}#${positionKey(position)}#pv${multiPv}`
  }

  get(key: string, depth: number): PositionEval | null {
    const entry = this.map.get(key)
    if (entry === undefined || entry.requestedDepth < depth) return null
    this.map.delete(key)
    this.map.set(key, entry)
    return entry
  }

  set(key: string, value: PositionEval): void {
    const existing = this.map.get(key)
    if (existing !== undefined && existing.requestedDepth > value.requestedDepth) return
    this.map.delete(key)
    this.map.set(key, value)
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value
      if (oldest === undefined) break
      this.map.delete(oldest)
    }
  }

  get size(): number {
    return this.map.size
  }
}

interface Waiting {
  readonly searchId: number
  readonly resolve: (result: AnalysisResult) => void
  readonly reject: (error: AnalyzerFailure) => void
  readonly timer: ReturnType<typeof setTimeout>
}

export interface AnalyzerOptions {
  readonly engineId: string
  readonly cache: PositionEvalCache
  readonly timeoutMs: number
}

export class PositionAnalyzer {
  private readonly unsubscribe: () => void
  private waiting: Waiting | null = null
  private generation = 0
  /** Searches actually sent to the engine (cache hits and terminal positions excluded). */
  searches = 0

  constructor(
    private readonly engine: EngineLike,
    private readonly options: AnalyzerOptions,
  ) {
    this.unsubscribe = engine.subscribe((event) => this.onEvent(event))
  }

  /** Cached evaluation at >= depth, or null (never searches). */
  peek(position: ReviewPosition, depth: number, multiPv = 1): PositionEval | null {
    const terminal = terminalEval(position.fen, depth)
    if (terminal !== null) return terminal
    return this.options.cache.get(PositionEvalCache.key(this.options.engineId, position, multiPv), depth)
  }

  /** `movetimeMs` caps the search time; the search ends at `depth` or the cap, whichever comes first. */
  async evaluate(position: ReviewPosition, depth: number, multiPv = 1, movetimeMs?: number): Promise<PositionEval> {
    const terminal = terminalEval(position.fen, depth)
    if (terminal !== null) return terminal
    const key = PositionEvalCache.key(this.options.engineId, position, multiPv)
    const cached = this.options.cache.get(key, depth)
    if (cached !== null) return cached
    const status = this.engine.getState().status
    if (status === 'error' || status === 'disposed') throw new AnalyzerFailure('engine-error')
    const result = await this.search({
      position: { startFen: position.startFen, moves: position.moves, fen: position.fen, legalMoveCount: countLegalMoves(position.fen) },
      limits: movetimeMs === undefined ? { depth } : { depth, movetime: movetimeMs },
      multiPv,
    })
    const lines: EvalLine[] = result.lines.flatMap((line) => {
      const uci = line.pvUci[0]
      return uci === undefined ? [] : [{ uci, san: line.pvSan[0] ?? null, score: line.score, pvSan: line.pvSan }]
    })
    const best = lines[0]
    if (!result.complete || best === undefined) throw new AnalyzerFailure('no-result', 'Stockfish returned no evaluation.')
    // Provisional (aspiration-window) bounds are not final evaluations; keep the value only.
    const value: PositionEval = { score: stripBound(best.score), lines, depth: result.depth, requestedDepth: depth, terminal: false }
    this.options.cache.set(key, value)
    return value
  }

  cancel(): void {
    this.generation += 1
    const waiting = this.waiting
    if (waiting !== null) {
      this.waiting = null
      clearTimeout(waiting.timer)
      this.engine.cancel()
      waiting.reject(new AnalyzerFailure('cancelled'))
    }
  }

  dispose(): void {
    this.cancel()
    this.unsubscribe()
  }

  private search(request: SearchRequest): Promise<AnalysisResult> {
    const generation = this.generation
    return new Promise<AnalysisResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.waiting?.timer === timer) {
          this.waiting = null
          this.engine.cancel()
          reject(new AnalyzerFailure('timeout'))
        }
      }, this.options.timeoutMs)
      this.searches += 1
      const searchId = this.engine.analyze(request)
      if (generation !== this.generation) {
        clearTimeout(timer)
        reject(new AnalyzerFailure('cancelled'))
        return
      }
      this.waiting = { searchId, resolve, reject, timer }
    })
  }

  private onEvent(event: EngineEvent): void {
    const waiting = this.waiting
    if (waiting === null) return
    if (event.type === 'state') {
      if (event.state.status === 'error' || event.state.status === 'disposed') {
        this.waiting = null
        clearTimeout(waiting.timer)
        waiting.reject(new AnalyzerFailure('engine-error', event.state.error?.message ?? 'engine error'))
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

function stripBound(score: WhiteScore): WhiteScore {
  if (score.bound === undefined) return score
  return score.kind === 'cp' ? { kind: 'cp', cp: score.cp } : { kind: 'mate', moves: score.moves, winner: score.winner }
}

/** Exact evaluation of a game-over position, or null when the side to move has legal moves. */
export function terminalEval(fen: string, depth: number): PositionEval | null {
  if (countLegalMoves(fen) > 0) return null
  let inCheck = false
  let turn: Color = 'w'
  try {
    const chess = new Chess(fen)
    inCheck = chess.inCheck()
    turn = chess.turn()
  } catch {
    return null
  }
  const score: WhiteScore = inCheck ? { kind: 'mate', moves: 0, winner: turn === 'w' ? 'b' : 'w' } : { kind: 'cp', cp: 0 }
  return { score, lines: [], depth, requestedDepth: depth, terminal: true }
}
