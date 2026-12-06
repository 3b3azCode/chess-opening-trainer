import { describe, expect, it, vi } from 'vitest'
import { Chess } from 'chess.js'
import { EngineService, goCommand } from '@/engine/engine.service'
import type { EngineEvent } from '@/engine/engine.service'
import type { AnalysisResult, EngineState, SearchRequest, UciScore } from '@/engine/engine.types'
import { EngineMoveClassifier } from '@/training/engine-classifier'
import type { EngineLike } from '@/training/engine-classifier'
import {
  classifyEngineMove,
  CLASSIFICATION_THRESHOLDS,
  primaryBadge,
  qualityForLoss,
  toMoverScore,
  PENDING_ENGINE,
  UNAVAILABLE_ENGINE,
} from '@/training/move-classification.service'
import type { EngineClassification, MoverScore } from '@/training/move-classification.types'
import { toWhiteScore } from '@/engine/score'
import { flush, MockEngine, planFor, MT_BUILD } from './helpers/mockEngine'
import { harness } from './helpers/training'

const cp = (value: number): MoverScore => ({ kind: 'cp', cp: value })
const mate = (moves: number): MoverScore => ({ kind: 'mate', moves })
const verdict = (baseline: MoverScore, played: MoverScore, options: { best?: boolean; depth?: number; complete?: boolean } = {}) =>
  classifyEngineMove({
    playedUci: 'e2e4',
    bestUci: options.best === true ? 'e2e4' : 'd2d4',
    baseline,
    played,
    baselineDepth: options.depth ?? 14,
    playedDepth: options.depth ?? 14,
    complete: options.complete ?? true,
  })

describe('centipawn thresholds (exact boundaries)', () => {
  it.each([
    [0, 'excellent'],
    [10, 'excellent'],
    [11, 'good'],
    [50, 'good'],
    [51, 'inaccuracy'],
    [100, 'inaccuracy'],
    [101, 'mistake'],
    [200, 'mistake'],
    [201, 'blunder'],
  ])('loss %i cp → %s', (loss, quality) => {
    expect(qualityForLoss(loss)).toBe(quality)
    expect(verdict(cp(30), cp(30 - loss)).quality).toBe(quality)
  })

  it('the engine move is Best regardless of a tiny score difference', () => {
    expect(verdict(cp(30), cp(30), { best: true }).quality).toBe('best')
  })

  it('a near-equivalent alternative is Excellent, not Best', () => {
    expect(verdict(cp(30), cp(28)).quality).toBe('excellent')
  })

  it('caps the verdict at inaccuracy inside decided positions (saturation)', () => {
    expect(verdict(cp(900), cp(500)).quality).toBe('inaccuracy')
    expect(verdict(cp(-500), cp(-900)).quality).toBe('inaccuracy')
    // Throwing a win away is not capped.
    expect(verdict(cp(450), cp(100)).quality).toBe('blunder')
  })

  it('clamps extreme centipawn scores before computing the loss', () => {
    const result = verdict(cp(3000), cp(-100))
    expect(result.cpLoss).toBe(CLASSIFICATION_THRESHOLDS.cpClamp + 100)
  })
})

describe('insufficient or inconsistent evidence', () => {
  it('returns unclassified for shallow, incomplete or contradictory results', () => {
    expect(verdict(cp(30), cp(0), { depth: 6 })).toMatchObject({ status: 'unclassified', reason: 'insufficient-depth', quality: null })
    expect(verdict(cp(30), cp(0), { complete: false })).toMatchObject({ status: 'unclassified', reason: 'incomplete' })
    expect(verdict(cp(0), cp(120))).toMatchObject({ status: 'unclassified', reason: 'inconsistent' })
  })
})

describe('perspective', () => {
  it('root scores are already the mover’s view for White and for Black', () => {
    const whiteRoot: UciScore = { kind: 'cp', value: 35 }
    const blackRoot: UciScore = { kind: 'cp', value: 35 }
    expect(toMoverScore(whiteRoot)).toEqual(cp(35))
    // The same raw score for Black to move means Black is better: White's view is negative.
    expect(toWhiteScore(blackRoot, 'b')).toEqual({ kind: 'cp', cp: -35 })
    expect(toMoverScore(blackRoot)).toEqual(cp(35))
  })
})

describe('mate rules', () => {
  it('keeping, shortening or lengthening a forced mate', () => {
    expect(verdict(mate(3), mate(3), { best: true })).toMatchObject({ quality: 'best', mateTransition: 'mate-kept' })
    expect(verdict(mate(3), mate(3))).toMatchObject({ quality: 'excellent', mateTransition: 'mate-kept' })
    expect(verdict(mate(3), mate(6))).toMatchObject({ quality: 'good', mateTransition: 'mate-kept' })
  })

  it('missing a forced mate depends on what remains', () => {
    expect(verdict(mate(2), cp(800))).toMatchObject({ quality: 'inaccuracy', mateTransition: 'mate-missed' })
    expect(verdict(mate(2), cp(150))).toMatchObject({ quality: 'mistake', mateTransition: 'mate-missed' })
    expect(verdict(mate(2), cp(-50))).toMatchObject({ quality: 'blunder', mateTransition: 'mate-missed' })
    expect(verdict(mate(2), mate(-4))).toMatchObject({ quality: 'blunder', mateTransition: 'mate-reversed' })
  })

  it('allowing or finding a forced mate', () => {
    expect(verdict(cp(20), mate(-3))).toMatchObject({ quality: 'blunder', mateTransition: 'mate-allowed' })
    expect(verdict(cp(-600), mate(-3))).toMatchObject({ quality: 'mistake', mateTransition: 'mate-allowed' })
    expect(verdict(cp(20), mate(4))).toMatchObject({ quality: 'excellent', mateTransition: 'mate-found' })
  })

  it('defending against a mate and delivering checkmate', () => {
    expect(verdict(mate(-5), mate(-5))).toMatchObject({ quality: 'excellent', mateTransition: 'mated-still' })
    expect(verdict(mate(-5), mate(-2))).toMatchObject({ quality: 'inaccuracy', mateTransition: 'mated-still' })
    expect(verdict(mate(-5), cp(0))).toMatchObject({ status: 'unclassified', reason: 'inconsistent' })
    expect(verdict(mate(1), mate(0))).toMatchObject({ quality: 'best', mateTransition: 'checkmate-delivered' })
  })

  it('never converts mates into centipawn losses', () => {
    expect(verdict(mate(2), cp(150)).cpLoss).toBeNull()
  })
})

describe('badge presentation policy', () => {
  const engine = (quality: EngineClassification['quality']): EngineClassification => ({ status: 'classified', quality, evidence: null, reason: null })

  it('book moves show the Book badge, even when the engine approves', () => {
    expect(primaryBadge({ repertoire: 'repertoire-primary', engine: UNAVAILABLE_ENGINE })).toBe('book')
    expect(primaryBadge({ repertoire: 'repertoire-primary', engine: engine('best') })).toBe('book')
    expect(primaryBadge({ repertoire: 'opponent-book', engine: PENDING_ENGINE })).toBe('book')
  })

  it('a verified serious engine verdict is never hidden by an opening label', () => {
    expect(primaryBadge({ repertoire: 'repertoire-alternative', engine: engine('mistake') })).toBe('mistake')
    expect(primaryBadge({ repertoire: 'book-outside-selection', engine: engine('blunder') })).toBe('blunder')
  })

  it('outside the repertoire: engine quality, pending, or neutral', () => {
    expect(primaryBadge({ repertoire: 'outside-repertoire', engine: engine('good') })).toBe('good')
    expect(primaryBadge({ repertoire: 'outside-repertoire', engine: PENDING_ENGINE })).toBe('pending')
    expect(primaryBadge({ repertoire: 'outside-repertoire', engine: UNAVAILABLE_ENGINE })).toBe('unclassified')
    expect(primaryBadge({ repertoire: 'known-mistake', engine: UNAVAILABLE_ENGINE })).toBe('opening-mistake')
  })
})

// ------------------------------------------------------------------ async classifier

class FakeEngine implements EngineLike {
  readonly requests: { id: number; request: SearchRequest }[] = []
  private seq = 0
  private readonly listeners = new Set<(event: EngineEvent) => void>()
  cancelled = 0
  state: EngineState = { status: 'ready', build: null, identity: null, applied: null, error: null, fallbackReason: null }

  analyze(request: SearchRequest): number {
    const id = ++this.seq
    this.requests.push({ id, request })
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
    return this.state
  }
  /** Answers request `index` with lines [uci, raw cp] (side to move = mover). */
  answer(index: number, lines: [string, UciScore][], depth = 14, complete = true): void {
    const { id, request } = this.requests[index]!
    const turn = request.position.fen.split(' ')[1] === 'b' ? 'b' : 'w'
    const result: AnalysisResult = {
      searchId: id,
      positionKey: 'k',
      fen: request.position.fen,
      turn,
      buildId: 'stockfish-19-full-mt',
      engineName: 'Stockfish 19 WASM Multithreaded',
      depth,
      multiPv: lines.length,
      lines: lines.map(([uci, raw], index_) => ({
        multipv: index_ + 1,
        depth,
        score: toWhiteScore(raw, turn),
        rawScore: raw,
        pvUci: [uci],
        pvSan: [uci],
      })),
      bestMove: lines[0]?.[0] ?? null,
      ponder: null,
      complete,
    }
    for (const listener of this.listeners) listener({ type: 'analysis', result })
  }
  fail(): void {
    this.state = { ...this.state, status: 'error', error: { code: 'WORKER_CRASHED', message: 'boom' } }
    for (const listener of this.listeners) listener({ type: 'state', state: this.state })
  }
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const afterE4 = (() => {
  const chess = new Chess()
  chess.move('e4')
  return chess.fen()
})()
const afterE4E5 = (() => {
  const chess = new Chess()
  chess.move('e4')
  chess.move('e5')
  return chess.fen()
})()
const job = (uci = 'e2e4', fenAfter = afterE4) => ({ position: { startFen: START, history: [], fen: START }, uci, fenAfter })

describe('EngineMoveClassifier (deterministic fake engine)', () => {
  it('uses the baseline line when the played move is listed (no second search)', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    const results: EngineClassification[] = []
    classifier.classify(job('d2d4', 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1'), (r) => results.push(r))
    await flush()
    expect(engine.requests[0]?.request.multiPv).toBe(3)
    engine.answer(0, [
      ['e2e4', { kind: 'cp', value: 30 }],
      ['d2d4', { kind: 'cp', value: 25 }],
      ['g1f3', { kind: 'cp', value: 20 }],
    ])
    await flush()
    expect(engine.requests).toHaveLength(1)
    expect(results[0]).toMatchObject({ status: 'classified', quality: 'excellent' })
    expect(results[0]?.evidence).toMatchObject({ method: 'baseline-line', cpLoss: 5, bestMoveUci: 'e2e4', baselineDepth: 14 })
  })

  it('runs a root-restricted searchmoves search at the baseline depth for an unlisted move', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    const results: EngineClassification[] = []
    const fenAfterA3 = 'rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR b KQkq - 0 1'
    classifier.classify(job('a2a3', fenAfterA3), (r) => results.push(r))
    await flush()
    engine.answer(0, [
      ['e2e4', { kind: 'cp', value: 30 }],
      ['d2d4', { kind: 'cp', value: 28 }],
      ['g1f3', { kind: 'cp', value: 25 }],
    ], 15)
    await flush()
    expect(engine.requests[1]?.request).toMatchObject({ searchMoves: ['a2a3'], multiPv: 1, limits: { depth: 15 } })
    expect(goCommand(engine.requests[1]!.request)).toBe('go depth 15 searchmoves a2a3')
    engine.answer(1, [['a2a3', { kind: 'cp', value: -40 }]], 15)
    await flush()
    expect(results[0]).toMatchObject({ status: 'classified', quality: 'inaccuracy' })
    expect(results[0]?.evidence).toMatchObject({ method: 'searchmoves', cpLoss: 70, playedDepth: 15 })
  })

  it('normalizes Black moves to Black’s point of view', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    const results: EngineClassification[] = []
    classifier.classify({ position: { startFen: START, history: ['e2e4'], fen: afterE4 }, uci: 'e7e5', fenAfter: afterE4E5 }, (r) => results.push(r))
    await flush()
    // Raw scores are from Black's view at the root (Black to move): e5 is the best by 15 cp.
    engine.answer(0, [
      ['c7c5', { kind: 'cp', value: -20 }],
      ['e7e5', { kind: 'cp', value: -35 }],
      ['e7e6', { kind: 'cp', value: -40 }],
    ])
    await flush()
    expect(results[0]).toMatchObject({ quality: 'good' })
    expect(results[0]?.evidence?.cpLoss).toBe(15)
  })

  it('reuses a cached baseline (prefetched in the background) for the next attempt', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    classifier.prefetch({ startFen: START, history: [], fen: START })
    await flush()
    engine.answer(0, [['e2e4', { kind: 'cp', value: 30 }]])
    await flush()
    const results: EngineClassification[] = []
    classifier.classify(job(), (r) => results.push(r))
    await flush()
    expect(engine.requests).toHaveLength(1)
    expect(results[0]).toMatchObject({ quality: 'best' })
  })

  it('cancelAll drops pending work and late results (stale protection)', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    const results: EngineClassification[] = []
    classifier.classify(job(), (r) => results.push(r))
    classifier.classify(job('d2d4'), (r) => results.push(r))
    await flush()
    classifier.cancelAll()
    expect(engine.cancelled).toBe(1)
    engine.answer(0, [['e2e4', { kind: 'cp', value: 30 }]])
    await flush()
    expect(results).toEqual([])
    expect(engine.requests).toHaveLength(1)
  })

  it('reports an engine failure as unclassified, never as a quality', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    const results: EngineClassification[] = []
    classifier.classify(job(), (r) => results.push(r))
    await flush()
    engine.fail()
    await flush()
    expect(results[0]).toMatchObject({ status: 'unclassified', quality: null, reason: 'engine-error' })
  })

  it('times out instead of waiting forever', async () => {
    vi.useFakeTimers()
    try {
      const engine = new FakeEngine()
      const classifier = new EngineMoveClassifier(engine, { timeoutMs: 1000 })
      const results: EngineClassification[] = []
      classifier.classify(job(), (r) => results.push(r))
      await vi.advanceTimersByTimeAsync(1001)
      expect(results[0]).toMatchObject({ status: 'unclassified', reason: 'timeout' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('works through the real EngineService and UCI (mock worker transport)', async () => {
    const mock = new MockEngine()
    const service = new EngineService({ transportFactory: mock.factory, planBuilds: planFor([MT_BUILD]), emitIntervalMs: 0 })
    const classifier = new EngineMoveClassifier(service)
    const results: EngineClassification[] = []
    classifier.classify(job('a2a3', 'rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR b KQkq - 0 1'), (r) => results.push(r))
    await flush()
    await flush()
    const worker = mock.last
    expect(worker.sent).toContain('go depth 14')
    worker.emit(
      'info depth 14 multipv 1 score cp 31 pv e2e4 e7e5',
      'info depth 14 multipv 2 score cp 27 pv d2d4 d7d5',
      'info depth 14 multipv 3 score cp 22 pv g1f3 d7d5',
      'bestmove e2e4 ponder e7e5',
    )
    await flush()
    await flush()
    expect(worker.sent).toContain('go depth 14 searchmoves a2a3')
    worker.emit('info depth 14 score cp -12 pv a2a3 e7e5', 'bestmove a2a3')
    await flush()
    await flush()
    expect(results[0]).toMatchObject({ status: 'classified', quality: 'good' })
    expect(results[0]?.evidence).toMatchObject({ cpLoss: 43, bestMoveSan: 'e4', engineName: 'Stockfish 19 WASM Multithreaded' })
    service.dispose()
  })
})

describe('session integration', () => {
  it('a correct repertoire move stays correct while the engine is pending; results attach to the right attempt', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    const h = harness({ scope: { kind: 'variation', variationId: 'italian.giuoco-piano.pianissimo' }, engineFeedback: true }, { classifier })
    h.session.start()
    await flush()
    // Background pre-analysis of the start position was requested.
    expect(engine.requests[0]?.request.position.moves).toEqual([])
    expect(h.play('e4')).toBe(true)
    const state = h.session.getState()
    expect(state.moves[0]).toMatchObject({ repertoire: 'repertoire-primary', engine: { status: 'pending' } })
    engine.answer(0, [['e2e4', { kind: 'cp', value: 30 }], ['d2d4', { kind: 'cp', value: 28 }], ['g1f3', { kind: 'cp', value: 25 }]])
    await flush()
    await flush()
    expect(h.session.getState().moves[0]?.engine).toMatchObject({ status: 'classified', quality: 'best' })
  })

  it('a rejected attempt receives its own classification, separate from the timeline', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    const h = harness({ scope: { kind: 'variation', variationId: 'italian.giuoco-piano.pianissimo' }, engineFeedback: true }, { classifier })
    h.session.start()
    expect(h.play('a3')).toBe(false)
    const attemptId = h.session.getState().attempts[0]!.attemptId
    await flush()
    // The unexpected move needs a deeper search (18): the depth-14 prefetch is cancelled and a new baseline starts.
    expect(engine.cancelled).toBe(1)
    const baseline = engine.requests.at(-1)!
    expect(baseline.request.limits.depth).toBe(18)
    engine.answer(engine.requests.length - 1, [['e2e4', { kind: 'cp', value: 30 }], ['d2d4', { kind: 'cp', value: 28 }], ['g1f3', { kind: 'cp', value: 25 }]], 18)
    await flush()
    await flush()
    const restricted = engine.requests.at(-1)!.request
    expect(restricted.searchMoves).toEqual(['a2a3'])
    engine.answer(engine.requests.length - 1, [['a2a3', { kind: 'cp', value: -10 }]], 18)
    await flush()
    await flush()
    const classified = h.session.getState().attemptClassifications[attemptId]
    expect(classified?.committed).toBe(false)
    expect(classified?.engine.status).not.toBe('pending')
    expect(h.session.getState().moves).toHaveLength(0)
  })

  it('stale results from a disposed session are dropped', async () => {
    const engine = new FakeEngine()
    const classifier = new EngineMoveClassifier(engine)
    const h = harness({ scope: { kind: 'variation', variationId: 'italian.giuoco-piano.pianissimo' }, engineFeedback: true }, { classifier })
    h.session.start()
    h.play('e4')
    await flush()
    h.session.dispose()
    engine.answer(0, [['e2e4', { kind: 'cp', value: 30 }]])
    await flush()
    expect(h.session.getState().moves[0]?.engine.status).toBe('pending')
  })

  it('training stays fully usable without an engine', () => {
    const h = harness({ scope: { kind: 'variation', variationId: 'italian.giuoco-piano.pianissimo' }, engineFeedback: true })
    h.session.start()
    expect(h.play('e4')).toBe(true)
    expect(h.session.getState().moves[0]?.engine.status).toBe('unavailable')
  })
})
