/**
 * Engine store integration: real EngineService + chess store, with a mock UCI transport
 * instead of the Stockfish WASM worker (no heavy assets in unit tests).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STARTING_FEN } from '@/chess'
import { EngineService } from '@/engine/engine.service'
import type { EngineBuild } from '@/engine/engine.types'
import { createChessStore } from '@/stores/chess.store'
import { createEngineStore } from '@/stores/engine.store'
import { flush, MockEngine, MT_BUILD, planFor, ST_BUILD } from './helpers/mockEngine'
import type { MockWorker } from './helpers/mockEngine'

const DEBOUNCE = 50

function setup(
  options: ConstructorParameters<typeof MockEngine>[0] = {},
  builds: EngineBuild[] = [MT_BUILD],
  storeOptions: { maxRecoveries?: number; recoveryDelayMs?: number } = {},
) {
  const mock = new MockEngine({ bestmoveOnStop: 'bestmove e2e4', ...options })
  let services = 0
  const engine = createEngineStore({
    createService: () => {
      services += 1
      return new EngineService({
        transportFactory: mock.factory,
        planBuilds: planFor(builds),
        hardwareConcurrency: 12,
        emitIntervalMs: 10,
      })
    },
    debounceMs: DEBOUNCE,
    maxRecoveries: 0,
    ...storeOptions,
  })
  const chess = createChessStore()
  return { mock, engine, chess, services: () => services }
}

/** Lets debounce, the async handshake and throttled emission run. */
async function settle(ms = DEBOUNCE + 20): Promise<void> {
  await flush()
  await vi.advanceTimersByTimeAsync(ms)
  await flush()
}

function positionsSent(worker: MockWorker): string[] {
  return worker.sent.filter((command) => command.startsWith('position '))
}

/** Answers the running search with a complete depth-16 MultiPV 3 result and bestmove. */
async function answer(worker: MockWorker, pvs: string[][], scores: number[] = [30, 20, 10]): Promise<void> {
  worker.emit(
    ...scores.map(
      (score, index) =>
        `info depth 16 seldepth 20 multipv ${index + 1} score cp ${score} nodes 16000 nps 800000 time 20 pv ${(pvs[index] ?? []).join(' ')}`,
    ),
    `bestmove ${pvs[0]?.[0] ?? '(none)'}`,
  )
  await settle(20)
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

describe('engine store: always-on analysis and position changes', () => {
  it('initializes the engine and analyzes automatically when a workspace connects', async () => {
    const { mock, engine, chess, services } = setup()
    engine.getState().connect(chess)
    await settle()
    expect(services()).toBe(1)
    expect(mock.workers).toHaveLength(1)
    expect(positionsSent(mock.last)).toEqual(['position startpos'])
    // There is no way to turn the engine off.
    expect('enable' in engine.getState()).toBe(false)
    expect('disable' in engine.getState()).toBe(false)
  })

  it('analyzes the displayed position automatically and shows real results with an engine arrow', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().connect(chess)
    await settle()
    expect(positionsSent(mock.last)).toEqual(['position startpos'])
    expect(mock.last.sent).toContain('go depth 16')

    await answer(mock.last, START_PVS)
    const { analysis } = engine.getState()
    expect(analysis?.depth).toBe(16)
    expect(analysis?.lines.map((line) => line.pvSan[0])).toEqual(['e4', 'd4', 'Nf3'])
    expect(analysis?.lines[0]?.score).toEqual({ kind: 'cp', cp: 30 })
    expect(chess.getState().annotations).toEqual([
      { kind: 'arrow', owner: 'engine', from: 'e2', to: 'e4', color: 'blue' },
    ])
  })

  it('reports scores from White’s perspective when Black is to move', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().connect(chess)
    chess.getState().tryMove('e2', 'e4')
    await settle()
    await answer(mock.last, [['e7e5'], ['c7c5'], ['e7e6']], [-30, -35, -40])
    expect(engine.getState().analysis?.lines[0]?.score).toEqual({ kind: 'cp', cp: 30 })
  })

  it('analyzes the historical prefix when navigating back, never the live position', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().connect(chess)
    chess.getState().tryMove('e2', 'e4')
    chess.getState().tryMove('e7', 'e5')
    chess.getState().tryMove('g1', 'f3')
    await settle()
    expect(positionsSent(mock.last).at(-1)).toBe('position startpos moves e2e4 e7e5 g1f3')
    await answer(mock.last, [['b8c6'], ['g8f6'], ['d7d6']], [-30, -40, -50])

    chess.getState().goToPrevious()
    // The old evaluation and arrow belong to another position: cleared immediately.
    expect(engine.getState().analysis).toBeNull()
    expect(chess.getState().annotations.filter((a) => a.owner === 'engine')).toEqual([])
    await settle()
    expect(positionsSent(mock.last).at(-1)).toBe('position startpos moves e2e4 e7e5')
  })

  it('drops stale results during rapid navigation and only shows the final position', async () => {
    const { mock, engine, chess } = setup({ bestmoveOnStop: null })
    engine.getState().connect(chess)
    chess.getState().tryMove('e2', 'e4')
    chess.getState().tryMove('e7', 'e5')
    await settle()
    const worker = mock.last
    expect(positionsSent(worker).at(-1)).toBe('position startpos moves e2e4 e7e5')

    // Navigate several times faster than the debounce.
    chess.getState().goToPrevious()
    chess.getState().goToPrevious()
    chess.getState().goToNext()
    await settle()
    // The old search (after 1...e5) reports late: its lines must not appear for 1.e4.
    worker.emit(
      'info depth 16 seldepth 20 multipv 1 score cp 40 nodes 1 nps 1 time 1 pv g1f3',
      'info depth 16 seldepth 20 multipv 2 score cp 30 nodes 1 nps 1 time 1 pv b1c3',
      'info depth 16 seldepth 20 multipv 3 score cp 20 nodes 1 nps 1 time 1 pv f1c4',
      'bestmove g1f3',
    )
    await settle(20)
    expect(engine.getState().analysis).toBeNull()
    expect(positionsSent(worker).at(-1)).toBe('position startpos moves e2e4')

    await answer(worker, [['e7e5'], ['c7c5'], ['e7e6']], [-30, -35, -40])
    expect(engine.getState().analysis?.positionKey).toBe(`${STARTING_FEN}|e2e4`)
    expect(engine.getState().analysis?.lines[0]?.pvSan[0]).toBe('e5')
  })

  it('reuses a cached deep-enough result instead of searching again', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().connect(chess)
    await settle()
    await answer(mock.last, START_PVS)

    chess.getState().tryMove('e2', 'e4')
    await settle()
    await answer(mock.last, [['e7e5'], ['c7c5'], ['e7e6']], [-30, -35, -40])
    const goCount = mock.last.sent.filter((c) => c.startsWith('go ')).length

    chess.getState().goToStart()
    await settle()
    expect(engine.getState().analysis?.lines[0]?.pvSan[0]).toBe('e4')
    expect(mock.last.sent.filter((c) => c.startsWith('go ')).length).toBe(goCount)
  })

  it('does not ask the engine about checkmate: the rules decide the result', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().connect(chess)
    await settle()
    await answer(mock.last, START_PVS)
    const goCount = mock.last.sent.filter((c) => c.startsWith('go ')).length

    for (const [from, to] of [
      ['f2', 'f3'],
      ['e7', 'e5'],
      ['g2', 'g4'],
      ['d8', 'h4'],
    ] as const) {
      chess.getState().tryMove(from, to)
    }
    await settle()
    expect(engine.getState().terminal).toEqual({ kind: 'checkmate', winner: 'b' })
    expect(engine.getState().analysis).toBeNull()
    expect(chess.getState().annotations.filter((a) => a.owner === 'engine')).toEqual([])
    expect(mock.last.sent.filter((c) => c.startsWith('go ')).length).toBe(goCount)
  })
})

describe('engine store: annotations', () => {
  it('never touches user arrows; hiding best moves removes only the engine arrow', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().connect(chess)
    chess.getState().toggleUserArrow('g1', 'f3', 'green')
    await settle()
    await answer(mock.last, START_PVS)
    expect(chess.getState().annotations.map((a) => a.owner).sort()).toEqual(['engine', 'user'])

    engine.getState().setShowBestMoves(false)
    expect(chess.getState().annotations).toEqual([
      { kind: 'arrow', owner: 'user', from: 'g1', to: 'f3', color: 'green' },
    ])
  })

  it('Show Best Moves is presentation only: the engine keeps analyzing and evaluating', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().setShowBestMoves(false)
    engine.getState().connect(chess)
    await settle()
    await answer(mock.last, START_PVS)
    // Hidden: no arrow, but the evaluation is real and present.
    expect(chess.getState().annotations).toEqual([])
    expect(engine.getState().analysis?.lines[0]?.score).toEqual({ kind: 'cp', cp: 30 })

    // A new position is still analyzed while hidden.
    chess.getState().tryMove('e2', 'e4')
    await settle()
    expect(positionsSent(mock.last).at(-1)).toBe('position startpos moves e2e4')
    await answer(mock.last, [['e7e5'], ['c7c5'], ['e7e6']], [-30, -35, -40])
    expect(engine.getState().analysis?.lines[0]?.score).toEqual({ kind: 'cp', cp: 30 })
    expect(chess.getState().annotations).toEqual([])
    expect(mock.workers).toHaveLength(1)

    engine.getState().setShowBestMoves(true)
    expect(chess.getState().annotations).toHaveLength(1)
  })
})

describe('engine store: failures and lifecycle', () => {
  it('reports engine errors without blocking the board, and recovers on retry', async () => {
    const failing = [MT_BUILD.id, ST_BUILD.id]
    const { mock, engine, chess } = setup({ failBuilds: failing }, [MT_BUILD, ST_BUILD])
    engine.getState().connect(chess)
    await settle()
    expect(engine.getState().status).toBe('error')
    expect(engine.getState().error?.message).toContain('cannot load')

    // Chess keeps working while the engine is down.
    expect(chess.getState().tryMove('e2', 'e4')).toBeTruthy()
    expect(chess.getState().snapshot.moves).toHaveLength(1)

    failing.length = 0
    engine.getState().retry()
    await settle()
    expect(engine.getState().status).toBe('analyzing')
    expect(positionsSent(mock.last).at(-1)).toBe('position startpos moves e2e4')
  })

  it('recovers automatically a bounded number of times, then waits for Retry', async () => {
    const failing = [MT_BUILD.id, ST_BUILD.id]
    const { mock, engine, chess } = setup({ failBuilds: failing }, [MT_BUILD, ST_BUILD], {
      maxRecoveries: 2,
      recoveryDelayMs: 100,
    })
    engine.getState().connect(chess)
    await settle()
    expect(engine.getState().status).toBe('error')
    expect(engine.getState().recoveryAttempts).toBe(1)

    failing.length = 0
    await settle(300)
    expect(engine.getState().status).toBe('analyzing')
    expect(engine.getState().recoveryAttempts).toBe(0)
    expect(positionsSent(mock.last).at(-1)).toBe('position startpos')
  })

  it('stops auto-recovering after the bound and exposes the error for manual Retry', async () => {
    const { engine, chess } = setup({ failBuilds: [MT_BUILD.id, ST_BUILD.id] }, [MT_BUILD, ST_BUILD], {
      maxRecoveries: 1,
      recoveryDelayMs: 50,
    })
    engine.getState().connect(chess)
    await settle(500)
    expect(engine.getState().status).toBe('error')
    expect(engine.getState().recoveryAttempts).toBe(1)
    expect(chess.getState().tryMove('e2', 'e4')).toBeTruthy()
  })

  it('survives StrictMode connect/disconnect/connect with a single worker', async () => {
    const { mock, engine, chess, services } = setup()
    const first = engine.getState().connect(chess)
    first()
    const second = engine.getState().connect(chess)
    await settle()
    expect(services()).toBe(1)
    expect(mock.workers).toHaveLength(1)
    await answer(mock.last, START_PVS)
    expect(chess.getState().annotations).toHaveLength(1)

    // Leaving the page cancels work and leaves no engine arrow behind.
    second()
    expect(chess.getState().annotations).toEqual([])
    chess.getState().tryMove('e2', 'e4')
    await settle()
    expect(positionsSent(mock.last)).toEqual(['position startpos'])
  })
})

describe('engine store: settings', () => {
  it('sends changed threads and hash to the running worker before its next search', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().connect(chess)
    await settle()
    await answer(mock.last, START_PVS)
    mock.last.sent.length = 0
    engine.getState().configure({ threads: 4, hashMb: 256 })
    await settle()
    expect(mock.last.sent).toEqual([]) // nothing to search again: the evaluation does not change
    chess.getState().tryMove('e2', 'e4')
    await settle()
    expect(mock.workers).toHaveLength(1)
    expect(mock.last.sent).toContain('setoption name Threads value 4')
    expect(mock.last.sent).toContain('setoption name Hash value 256')
    expect(engine.getState().applied).toMatchObject({ threads: 4, hashMb: 256 })
  })

  it('analyzes the board again when the depth or the number of lines changes', async () => {
    const { mock, engine, chess } = setup()
    engine.getState().connect(chess)
    await settle()
    await answer(mock.last, START_PVS)
    engine.getState().configure({ standardDepth: 18, multiPv: 1 })
    await settle()
    expect(mock.last.sent).toContain('setoption name MultiPV value 1')
    expect(mock.last.sent.at(-1)).toBe('go depth 18')
  })

  it('saves settings without starting the engine when no board is connected', async () => {
    const saved = vi.fn()
    const createService = vi.fn()
    const engine = createEngineStore({ createService, saveConfig: saved })
    engine.getState().configure({ hashMb: 256, deepDepth: 24 })
    await settle()
    expect(createService).not.toHaveBeenCalled()
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ hashMb: 256, deepDepth: 24, standardDepth: 16 }))
  })
})
