import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STARTING_FEN } from '@/chess'
import { EngineService } from '@/engine/engine.service'
import type { EngineEvent } from '@/engine/engine.service'
import type { EngineBuild, SearchRequest } from '@/engine/engine.types'
import { flush, MockEngine, MT_BUILD, planFor, ST_BUILD, unsupportedPlan } from './helpers/mockEngine'

const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
const AFTER_E4_E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'

function request(moves: string[], fen: string, overrides: Partial<SearchRequest> = {}): SearchRequest {
  return {
    position: { startFen: STARTING_FEN, moves, fen, legalMoveCount: 20 },
    limits: { depth: 16 },
    multiPv: 3,
    ...overrides,
  }
}

function setup(options: ConstructorParameters<typeof MockEngine>[0] = {}, builds: EngineBuild[] = [MT_BUILD]) {
  const mock = new MockEngine(options)
  const service = new EngineService({
    transportFactory: mock.factory,
    planBuilds: planFor(builds),
    hardwareConcurrency: 12,
    emitIntervalMs: 50,
  })
  const events: EngineEvent[] = []
  service.subscribe((event) => events.push(event))
  const results = () =>
    events.filter((e): e is Extract<EngineEvent, { type: 'analysis' }> => e.type === 'analysis').map((e) => e.result)
  return { mock, service, events, results }
}

function depthLines(depth: number, scores: number[], pvs: string[][]): string[] {
  return scores.map(
    (score, index) =>
      `info depth ${depth} seldepth ${depth + 4} multipv ${index + 1} score cp ${score} nodes ${depth * 1000} nps 800000 time ${depth * 10} pv ${(pvs[index] ?? []).join(' ')}`,
  )
}

const START_PVS = [
  ['e2e4', 'e7e5'],
  ['d2d4', 'd7d5'],
  ['g1f3', 'g8f6'],
]

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('EngineService: initialization', () => {
  it('performs the UCI handshake and configures supported options in order', async () => {
    const { mock, service } = setup()
    await service.init()
    expect(mock.last.sent).toEqual([
      'uci',
      'setoption name Threads value 2',
      'setoption name Hash value 64',
      'setoption name MultiPV value 3',
      'setoption name UCI_LimitStrength value false',
      'setoption name Skill Level value 20',
      'setoption name Ponder value false',
      'isready',
    ])
    const state = service.getState()
    expect(state.status).toBe('ready')
    expect(state.identity?.name).toBe('Stockfish 19 WASM Multithreaded')
    expect(state.identity?.options.get('EvalFile')?.default).toBe('nn-1a298aa575a0.nnue')
    expect(state.applied).toEqual({ threads: 2, hashMb: 64, multiPv: 3 })
    expect(state.build?.id).toBe('stockfish-19-full-mt')
  })

  it('only sets options the engine advertises', async () => {
    const { mock, service } = setup({ handshake: ['id name Mini', 'option name Hash type spin default 1 min 1 max 32', 'uciok'] })
    await service.init()
    expect(mock.last.sent).toEqual(['uci', 'setoption name Hash value 32', 'isready'])
    expect(service.getState().applied).toEqual({ threads: 1, hashMb: 32, multiPv: 1 })
  })

  it('never sets Threads on a single-threaded build', async () => {
    const { mock, service } = setup({}, [ST_BUILD])
    await service.init()
    expect(mock.last.sent.some((c) => c.startsWith('setoption name Threads'))).toBe(false)
    expect(service.getState().applied?.threads).toBe(1)
  })

  it('is lazy and idempotent: one worker for concurrent init calls', async () => {
    const { mock, service } = setup()
    expect(mock.workers).toHaveLength(0)
    await Promise.all([service.init(), service.init(), service.init()])
    await service.init()
    expect(mock.workers).toHaveLength(1)
  })

  it('reports UNSUPPORTED without creating a worker', async () => {
    const mock = new MockEngine()
    const service = new EngineService({ transportFactory: mock.factory, planBuilds: unsupportedPlan() })
    await expect(service.init()).rejects.toThrow(/WebAssembly/)
    expect(service.getState().status).toBe('error')
    expect(service.getState().error?.code).toBe('UNSUPPORTED')
    expect(mock.workers).toHaveLength(0)
  })

  it('falls back to the full single-threaded build when the threaded build cannot load, and says why', async () => {
    const { mock, service } = setup({ failBuilds: ['stockfish-19-full-mt'] }, [MT_BUILD, ST_BUILD])
    await service.init()
    const state = service.getState()
    expect(state.build?.id).toBe('stockfish-19-full-st')
    expect(state.fallbackReason).toMatch(/multi-threaded failed to start/)
    expect(mock.workers.map((w) => w.build.id)).toEqual(['stockfish-19-full-st'])
  })

  it('times out a silent handshake, then falls back', async () => {
    const { mock, service } = setup({ handshakeFor: { 'stockfish-19-full-mt': null } }, [MT_BUILD, ST_BUILD])
    const init = service.init()
    await flush()
    vi.advanceTimersByTime(90_000)
    await init
    expect(mock.workers[0]?.terminated).toBe(true)
    expect(service.getState().build?.id).toBe('stockfish-19-full-st')
    expect(service.getState().fallbackReason).toMatch(/No response/)
  })

  it('ends in an error state when every build fails, and retry recovers', async () => {
    const { mock, service } = setup({ handshake: null }, [MT_BUILD])
    const init = service.init()
    await flush()
    vi.advanceTimersByTime(90_000)
    await expect(init).rejects.toThrow()
    expect(service.getState()).toMatchObject({ status: 'error', error: { code: 'HANDSHAKE_TIMEOUT' } })

    mock.options.handshake = undefined
    await service.retry()
    expect(service.getState().status).toBe('ready')
    expect(mock.workers).toHaveLength(2)
  })

  it('treats a worker error during load as a load failure', async () => {
    const { mock, service } = setup({ handshake: null }, [MT_BUILD])
    const init = service.init()
    await flush()
    mock.last.crash('Engine worker error (wasm fetch failed).')
    await expect(init).rejects.toThrow(/wasm fetch failed/)
    expect(service.getState().error?.code).toBe('LOAD_FAILED')
  })
})

describe('EngineService: searching', () => {
  it('sends ucinewgame, a barrier, the position with history and go', async () => {
    const { mock, service } = setup()
    await service.init()
    mock.last.sent.length = 0
    service.analyze(request(['e2e4', 'e7e5'], AFTER_E4_E5))
    await flush()
    expect(mock.last.sent).toEqual(['ucinewgame', 'isready', 'position startpos moves e2e4 e7e5', 'go depth 16'])
    expect(service.getState().status).toBe('analyzing')
  })

  it('analyzes historical positions with their own move prefix and a custom start FEN', async () => {
    const { mock, service } = setup()
    await service.init()
    const start = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    service.analyze({
      position: { startFen: start, moves: ['e2e4'], fen: '4k3/8/8/8/4P3/8/8/4K3 b - - 0 1', legalMoveCount: 5 },
      limits: { depth: 12 },
      multiPv: 3,
    })
    await flush()
    expect(mock.last.sent.slice(-2)).toEqual([`position fen ${start} moves e2e4`, 'go depth 12'])
  })

  it('emits only complete MultiPV depths, throttled, with White-perspective scores and SAN', async () => {
    const { mock, service, results } = setup()
    await service.init()
    service.analyze(request(['e2e4'], AFTER_E4))
    await flush()

    // Depth 10 is incomplete (2 of 3 lines): nothing to report yet.
    mock.last.emit(...depthLines(10, [-30, -35, -40], [['e7e5'], ['c7c5'], ['e7e6']]).slice(0, 2))
    vi.advanceTimersByTime(100)
    expect(results()).toHaveLength(0)

    mock.last.emit(...depthLines(10, [-30, -35, -40], [['e7e5', 'g1f3'], ['c7c5'], ['e7e6']]))
    mock.last.emit(...depthLines(11, [-28, -33, -41], [['e7e5'], ['c7c5'], ['e7e6']]))
    expect(results()).toHaveLength(0) // throttled
    vi.advanceTimersByTime(50)
    const [first] = results()
    expect(first?.depth).toBe(11)
    expect(first?.complete).toBe(false)
    expect(first?.lines.map((l) => l.multipv)).toEqual([1, 2, 3])
    // Black to move, engine says -28 for Black => +0.28 for White.
    expect(first?.lines[0]?.score).toEqual({ kind: 'cp', cp: 28 })
    expect(first?.lines[0]?.pvSan).toEqual(['e5'])
    expect(first?.lines[1]?.pvSan).toEqual(['c5'])

    mock.last.emit('bestmove e7e5 ponder g1f3')
    const final = results().at(-1)
    expect(final).toMatchObject({ complete: true, bestMove: 'e7e5', ponder: 'g1f3', depth: 11 })
    expect(service.getState().status).toBe('ready')
  })

  it('ignores provisional bound scores and lines whose PV is empty or illegal', async () => {
    const { mock, service, results } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN, { multiPv: 1 }))
    await flush()
    mock.last.emit('info depth 8 multipv 1 score cp 50 lowerbound pv e2e4')
    mock.last.emit('info depth 8 multipv 1 score cp 40 pv')
    mock.last.emit('info depth 8 multipv 1 score cp 40 pv e2e5')
    mock.last.emit('bestmove e2e4')
    const final = results().at(-1)
    expect(final?.lines).toEqual([])
  })

  it('expects fewer lines when the position has fewer legal moves than MultiPV', async () => {
    const { mock, service, results } = setup()
    await service.init()
    const fen = '7k/8/8/8/8/8/6q1/7K w - - 0 1' // only Kxg2 is legal
    service.analyze({ position: { startFen: fen, moves: [], fen, legalMoveCount: 1 }, limits: { depth: 10 }, multiPv: 3 })
    await flush()
    mock.last.emit('info depth 10 multipv 1 score cp 0 pv h1g2')
    vi.advanceTimersByTime(50)
    expect(results()[0]?.lines.map((l) => l.pvSan[0])).toEqual(['Kxg2'])
    expect(results()[0]?.multiPv).toBe(1)
  })

  it('normalizes mate scores', async () => {
    const { mock, service, results } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN, { multiPv: 1 }))
    await flush()
    mock.last.emit('info depth 20 multipv 1 score mate -3 pv e2e4', 'bestmove e2e4')
    expect(results().at(-1)?.lines[0]?.score).toEqual({ kind: 'mate', moves: 3, winner: 'b' })
  })

  it('reports terminal positions without asking the engine', async () => {
    const { mock, service, results } = setup()
    await service.init()
    mock.last.sent.length = 0
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'
    service.analyze({ position: { startFen: STARTING_FEN, moves: [], fen, legalMoveCount: 0 }, limits: { depth: 16 }, multiPv: 3 })
    await flush()
    expect(mock.last.sent).toEqual([])
    expect(results().at(-1)).toMatchObject({ complete: true, lines: [], bestMove: null })
  })

  it('handles "bestmove (none)"', async () => {
    const { mock, service, results } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN))
    await flush()
    mock.last.emit('bestmove (none)')
    expect(results().at(-1)).toMatchObject({ complete: true, bestMove: null })
    expect(service.getState().status).toBe('ready')
  })

  it('sends ucinewgame only when the start position changes', async () => {
    const { mock, service } = setup()
    await service.init()
    service.analyze(request(['e2e4'], AFTER_E4))
    await flush()
    mock.last.emit('bestmove e7e5')
    await flush()
    mock.last.sent.length = 0
    service.analyze(request(['e2e4', 'e7e5'], AFTER_E4_E5))
    await flush()
    expect(mock.last.sent).toEqual(['position startpos moves e2e4 e7e5', 'go depth 16'])
  })
})

describe('EngineService: opponent strength limit', () => {
  it('limits only searches that ask for it, clamped to the engine range, and restores full strength', async () => {
    const { mock, service } = setup()
    await service.init()
    mock.last.sent.length = 0
    service.analyze(request(['e2e4'], AFTER_E4, { limitElo: 1400, multiPv: 1, limits: { movetime: 1500 } }))
    await flush()
    expect(mock.last.sent).toContain('setoption name UCI_LimitStrength value true')
    expect(mock.last.sent).toContain('setoption name UCI_Elo value 1400')
    mock.last.emit('bestmove e7e5')
    await flush()

    mock.last.sent.length = 0
    service.analyze(request(['e2e4'], AFTER_E4, { limitElo: 1400, multiPv: 1, limits: { movetime: 1500 } }))
    await flush()
    expect(mock.last.sent.some((c) => c.startsWith('setoption name UCI'))).toBe(false)
    mock.last.emit('bestmove e7e5')
    await flush()

    mock.last.sent.length = 0
    service.analyze(request(['e2e4'], AFTER_E4, { limitElo: 400, multiPv: 1 }))
    await flush()
    expect(mock.last.sent).toContain('setoption name UCI_Elo value 1320')
    mock.last.emit('bestmove e7e5')
    await flush()

    mock.last.sent.length = 0
    service.analyze(request(['e2e4'], AFTER_E4))
    await flush()
    expect(mock.last.sent).toContain('setoption name UCI_LimitStrength value false')
    expect(mock.last.sent.indexOf('setoption name UCI_LimitStrength value false')).toBeLessThan(mock.last.sent.indexOf('go depth 16'))
  })
})

describe('EngineService: cancellation and stale results', () => {
  it('stops the old search and waits for its bestmove before starting the new one', async () => {
    const { mock, service, results } = setup()
    await service.init()
    const firstId = service.analyze(request(['e2e4'], AFTER_E4))
    await flush()
    mock.last.sent.length = 0

    const secondId = service.analyze(request(['e2e4', 'e7e5'], AFTER_E4_E5))
    await flush()
    expect(mock.last.sent).toEqual(['stop'])

    // Late output of the cancelled search must not leak into anything.
    mock.last.emit(...depthLines(18, [-900, -901, -902], [['e7e5'], ['c7c5'], ['e7e6']]))
    vi.advanceTimersByTime(200)
    expect(results()).toHaveLength(0)

    mock.last.emit('bestmove e7e5')
    await flush()
    expect(mock.last.sent).toEqual(['stop', 'position startpos moves e2e4 e7e5', 'go depth 16'])

    mock.last.emit(...depthLines(12, [40, 30, 20], START_PVS.map(() => ['g1f3'])), 'bestmove g1f3')
    const all = results()
    expect(all.every((r) => r.searchId === secondId)).toBe(true)
    expect(all.some((r) => r.searchId === firstId)).toBe(false)
    expect(all.at(-1)?.fen).toBe(AFTER_E4_E5)
  })

  it('keeps only the newest of many rapid requests', async () => {
    const { mock, service } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN))
    await flush()
    service.analyze(request(['e2e4'], AFTER_E4))
    service.analyze(request(['e2e4', 'e7e5'], AFTER_E4_E5))
    service.analyze(request(['d2d4'], 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1'))
    await flush()
    expect(mock.last.sent.filter((c) => c === 'stop')).toHaveLength(1)
    mock.last.emit('bestmove e2e4')
    await flush()
    const positions = mock.last.sent.filter((c) => c.startsWith('position'))
    expect(positions).toEqual(['position startpos', 'position startpos moves d2d4'])
  })

  it('cancels a search whose barrier is still pending without ever sending its go', async () => {
    const { mock, service } = setup({ autoReady: false })
    const init = service.init()
    await flush()
    mock.last.emit('readyok')
    await init
    service.analyze(request([], STARTING_FEN)) // waits on ucinewgame barrier
    await flush()
    service.analyze(request(['e2e4'], AFTER_E4))
    await flush()
    mock.last.emit('readyok')
    await flush()
    const gos = mock.last.sent.filter((c) => c.startsWith('position'))
    expect(gos).toEqual(['position startpos moves e2e4'])
  })

  it('replaces an unresponsive worker when stop is not answered in time', async () => {
    const { mock, service, results } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN))
    await flush()
    service.analyze(request(['e2e4'], AFTER_E4))
    await flush()
    vi.advanceTimersByTime(4_000)
    await flush()
    expect(mock.workers).toHaveLength(2)
    expect(mock.workers[0]?.terminated).toBe(true)
    expect(mock.last.sent).toContain('position startpos moves e2e4')
    // A late bestmove from the dead worker is ignored.
    mock.workers[0]?.emit('bestmove e2e4')
    expect(results()).toHaveLength(0)
  })

  it('times out a search: asks for stop and reports the partial result', async () => {
    const { mock, service, results } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN, { multiPv: 1 }))
    await flush()
    mock.last.emit('info depth 30 multipv 1 score cp 20 pv e2e4')
    vi.advanceTimersByTime(180_000)
    expect(mock.last.sent.at(-1)).toBe('stop')
    mock.last.emit('bestmove e2e4')
    expect(results().at(-1)).toMatchObject({ complete: true, depth: 30, bestMove: 'e2e4' })
  })

  it('user stop keeps the result so far; cancel discards it', async () => {
    const { mock, service, results } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN, { multiPv: 1 }))
    await flush()
    mock.last.emit('info depth 9 multipv 1 score cp 25 pv e2e4')
    service.stop()
    expect(mock.last.sent.at(-1)).toBe('stop')
    mock.last.emit('bestmove e2e4')
    expect(results().at(-1)).toMatchObject({ complete: true, depth: 9 })

    const count = results().length
    service.analyze(request(['e2e4'], AFTER_E4, { multiPv: 1 }))
    await flush()
    mock.last.emit('info depth 9 multipv 1 score cp -25 pv e7e5')
    service.cancel()
    mock.last.emit('bestmove e7e5')
    vi.advanceTimersByTime(200)
    expect(results()).toHaveLength(count)
    expect(service.getState().status).toBe('ready')
  })

  it('applies MultiPV / Threads changes only between searches, behind a barrier', async () => {
    const { mock, service } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN))
    await flush()
    service.configure({ threads: 4, hashMb: 128 })
    service.analyze(request([], STARTING_FEN, { multiPv: 1 }))
    await flush()
    expect(mock.last.sent.at(-1)).toBe('stop')
    expect(mock.last.sent.some((c) => c.includes('Threads value 4'))).toBe(false)
    mock.last.sent.length = 0
    mock.last.emit('bestmove e2e4')
    await flush()
    expect(mock.last.sent).toEqual([
      'setoption name Threads value 4',
      'setoption name Hash value 128',
      'setoption name MultiPV value 1',
      'isready',
      'position startpos',
      'go depth 16',
    ])
    expect(service.getState().applied).toEqual({ threads: 4, hashMb: 128, multiPv: 1 })
  })
})

describe('EngineService: failures and disposal', () => {
  it('goes to an error state when the worker crashes mid-search; retry creates a new worker', async () => {
    const { mock, service } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN))
    await flush()
    mock.last.crash()
    expect(service.getState()).toMatchObject({ status: 'error', error: { code: 'WORKER_CRASHED' } })
    expect(mock.workers[0]?.terminated).toBe(true)
    await service.retry()
    expect(service.getState().status).toBe('ready')
    expect(mock.workers).toHaveLength(2)
  })

  it('does not auto-restart after an error; analyze waits for an explicit retry', async () => {
    const { mock, service } = setup()
    await service.init()
    mock.last.crash()
    service.analyze(request([], STARTING_FEN))
    await flush()
    expect(mock.workers).toHaveLength(1)
  })

  it('dispose terminates the worker, stops events and ignores later calls', async () => {
    const { mock, service, events } = setup()
    await service.init()
    service.analyze(request([], STARTING_FEN))
    await flush()
    service.dispose()
    expect(mock.last.terminated).toBe(true)
    expect(mock.last.sent.at(-1)).toBe('quit')
    const count = events.length
    service.analyze(request(['e2e4'], AFTER_E4))
    mock.last.emit('bestmove e2e4')
    await flush()
    expect(events).toHaveLength(count)
    await expect(service.init()).rejects.toThrow(/disposed/)
  })

  it('lazily initializes on the first analyze and runs it once ready', async () => {
    const { mock, service, results } = setup()
    service.analyze(request([], STARTING_FEN, { multiPv: 1 }))
    await flush()
    expect(mock.workers).toHaveLength(1)
    expect(mock.last.sent).toContain('position startpos')
    mock.last.emit('info depth 5 multipv 1 score cp 20 pv e2e4', 'bestmove e2e4')
    expect(results().at(-1)?.complete).toBe(true)
  })
})

