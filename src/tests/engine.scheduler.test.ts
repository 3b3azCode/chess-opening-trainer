import { describe, expect, it } from 'vitest'
import { ENGINE_PRIORITY, EngineScheduler } from '@/engine/engine.scheduler'
import type { SchedulableEngine } from '@/engine/engine.scheduler'
import type { EngineEvent } from '@/engine/engine.service'
import type { AnalysisResult, EngineState, SearchRequest } from '@/engine/engine.types'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

function req(moves: string[]): SearchRequest {
  return {
    position: { startFen: START, moves, fen: START, legalMoveCount: 20 },
    limits: { depth: 10 },
    multiPv: 1,
  }
}

class FakeEngine implements SchedulableEngine {
  readonly started: { id: number; moves: string[] }[] = []
  cancelled = 0
  private nextId = 1
  private listeners = new Set<(event: EngineEvent) => void>()
  analyze(request: SearchRequest): number {
    const id = this.nextId++
    this.started.push({ id, moves: [...request.position.moves] })
    return id
  }
  cancel(): void {
    this.cancelled += 1
  }
  stop(): void {}
  subscribe(listener: (event: EngineEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
  getState(): EngineState {
    return { status: 'ready' } as EngineState
  }
  emit(event: EngineEvent): void {
    for (const l of [...this.listeners]) l(event)
  }
  finish(id: number, moves: string[]): void {
    const result = {
      searchId: id,
      positionKey: `${START}|${moves.join(' ')}`,
      complete: true,
      depth: 10,
      lines: [],
    } as unknown as AnalysisResult
    this.emit({ type: 'analysis', result })
  }
}

describe('EngineScheduler', () => {
  it('runs one search at a time and starts the next after the result completes', () => {
    const engine = new FakeEngine()
    const scheduler = new EngineScheduler(engine)
    const review = scheduler.client('review', ENGINE_PRIORITY.review)
    const live = scheduler.client('live', ENGINE_PRIORITY.live)
    const reviewResults: number[] = []
    review.subscribe((e) => e.type === 'analysis' && reviewResults.push(e.result.searchId))
    const id = review.analyze(req(['e2e4']))
    expect(engine.started).toHaveLength(1)
    // Same priority class is irrelevant here: live outranks review, so it preempts.
    live.analyze(req(['d2d4']))
    expect(engine.started.map((s) => s.moves[0])).toEqual(['e2e4', 'd2d4'])
    engine.finish(2, ['d2d4'])
    // Review restarts from scratch after live completes.
    expect(engine.started.map((s) => s.moves[0])).toEqual(['e2e4', 'd2d4', 'e2e4'])
    engine.finish(3, ['e2e4'])
    expect(reviewResults).toEqual([id])
  })

  it('routes results only to the owning client with the client search id', () => {
    const engine = new FakeEngine()
    const scheduler = new EngineScheduler(engine)
    const a = scheduler.client('a', ENGINE_PRIORITY.live)
    const b = scheduler.client('b', ENGINE_PRIORITY.live)
    const seenA: number[] = []
    const seenB: number[] = []
    a.subscribe((e) => e.type === 'analysis' && seenA.push(e.result.searchId))
    b.subscribe((e) => e.type === 'analysis' && seenB.push(e.result.searchId))
    const idA = a.analyze(req(['e2e4']))
    b.analyze(req(['d2d4']))
    engine.finish(1, ['e2e4'])
    expect(seenA).toEqual([idA])
    expect(seenB).toEqual([])
    expect(engine.started).toHaveLength(2)
  })

  it('drops stale results: a newer request of the same client replaces the old one', () => {
    const engine = new FakeEngine()
    const scheduler = new EngineScheduler(engine)
    const live = scheduler.client('live', ENGINE_PRIORITY.live)
    const seen: number[] = []
    live.subscribe((e) => e.type === 'analysis' && seen.push(e.result.searchId))
    live.analyze(req(['e2e4']))
    const second = live.analyze(req(['d2d4']))
    engine.finish(1, ['e2e4']) // late result of the replaced request
    expect(seen).toEqual([])
    engine.finish(2, ['d2d4'])
    expect(seen).toEqual([second])
  })

  it('classification outranks live analysis and live resumes afterwards', () => {
    const engine = new FakeEngine()
    const scheduler = new EngineScheduler(engine)
    const live = scheduler.client('live', ENGINE_PRIORITY.live)
    const classify = scheduler.client('classify', ENGINE_PRIORITY.classify)
    live.analyze(req(['e2e4']))
    classify.analyze(req(['g1f3']))
    expect(scheduler.load.running).toBe('classify')
    expect(scheduler.load.queued).toEqual(['live'])
    engine.finish(2, ['g1f3'])
    expect(scheduler.load.running).toBe('live')
  })

  it('cancel drops a running request and lets the next one start', () => {
    const engine = new FakeEngine()
    const scheduler = new EngineScheduler(engine)
    const live = scheduler.client('live', ENGINE_PRIORITY.live)
    const review = scheduler.client('review', ENGINE_PRIORITY.review)
    live.analyze(req(['e2e4']))
    review.analyze(req(['d2d4']))
    live.cancel()
    expect(scheduler.load.running).toBe('review')
    review.dispose()
    expect(scheduler.load.running).toBeNull()
  })

  it('requeues the running search when the engine fails and resumes on ready', () => {
    const engine = new FakeEngine()
    const scheduler = new EngineScheduler(engine)
    const live = scheduler.client('live', ENGINE_PRIORITY.live)
    live.analyze(req(['e2e4']))
    engine.emit({ type: 'state', state: { status: 'error' } as EngineState })
    expect(scheduler.load.running).toBeNull()
    expect(scheduler.load.queued).toEqual(['live'])
    engine.emit({ type: 'state', state: { status: 'ready' } as EngineState })
    expect(scheduler.load.running).toBe('live')
  })
})
