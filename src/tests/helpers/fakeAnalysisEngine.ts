import { Chess } from 'chess.js'
import { positionKey } from '@/engine/engine.service'
import type { EngineEvent } from '@/engine/engine.service'
import type { AnalysisResult, CandidateLine, EngineState, SearchRequest, UciScore } from '@/engine/engine.types'
import type { EngineLike } from '@/training/engine-classifier'

export interface ScriptedScores {
  /** Scores (side to move) of the top lines for a position; default [30, 10, -20]. */
  top?: (fen: string, moves: readonly string[]) => UciScore[]
  /** Score for a root-restricted search of one move. */
  restricted?: (fen: string, uci: string) => UciScore
}

/**
 * Deterministic stand-in for the engine: answers every search from the legal moves of the
 * analyzed position. It proves the pipeline's plumbing; it is NOT a Stockfish result.
 */
export class FakeAnalysisEngine implements EngineLike {
  readonly requests: SearchRequest[] = []
  cancelled = 0
  failAfter: number | null = null
  private nextId = 1
  private readonly listeners = new Set<(event: EngineEvent) => void>()

  constructor(private readonly scripts: ScriptedScores = {}) {}

  analyze(request: SearchRequest): number {
    const id = this.nextId++
    this.requests.push(request)
    queueMicrotask(() => this.answer(id, request))
    return id
  }

  cancel(): void {
    this.cancelled += 1
  }

  subscribe(listener: (event: EngineEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState(): EngineState {
    return { status: 'ready' } as EngineState
  }

  private answer(searchId: number, request: SearchRequest): void {
    if (this.failAfter !== null && this.requests.length > this.failAfter) {
      for (const listener of this.listeners) listener({ type: 'state', state: { status: 'error' } as EngineState })
      return
    }
    const chess = new Chess(request.position.fen)
    const legal = chess.moves({ verbose: true })
    const depth = request.limits.depth ?? 16
    const turn = chess.turn()
    const lines: CandidateLine[] = []
    const make = (uci: string, san: string, raw: UciScore, rank: number): CandidateLine => ({
      multipv: rank,
      depth,
      score: raw.kind === 'cp' ? { kind: 'cp', cp: turn === 'w' ? raw.value : -raw.value } : { kind: 'mate', moves: Math.abs(raw.value), winner: raw.value > 0 ? turn : turn === 'w' ? 'b' : 'w' },
      rawScore: raw,
      pvUci: [uci],
      pvSan: [san],
    })
    if (request.searchMoves !== undefined) {
      const uci = request.searchMoves[0] as string
      const move = legal.find((m) => `${m.from}${m.to}${m.promotion ?? ''}` === uci)
      const raw = this.scripts.restricted?.(request.position.fen, uci) ?? { kind: 'cp' as const, value: -50 }
      if (move !== undefined) lines.push(make(uci, move.san, raw, 1))
    } else {
      const scores = this.scripts.top?.(request.position.fen, request.position.moves) ?? [
        { kind: 'cp', value: 30 },
        { kind: 'cp', value: 10 },
        { kind: 'cp', value: -20 },
      ]
      legal.slice(0, Math.min(request.multiPv, scores.length)).forEach((move, index) => {
        lines.push(make(`${move.from}${move.to}${move.promotion ?? ''}`, move.san, scores[index] as UciScore, index + 1))
      })
    }
    const result: AnalysisResult = {
      searchId,
      positionKey: positionKey(request.position),
      fen: request.position.fen,
      turn,
      buildId: 'test-build' as never,
      engineName: 'Fake engine',
      depth,
      multiPv: request.multiPv,
      lines,
      bestMove: lines[0]?.pvUci[0] ?? null,
      ponder: null,
      complete: true,
    }
    for (const listener of this.listeners) listener({ type: 'analysis', result })
  }
}
