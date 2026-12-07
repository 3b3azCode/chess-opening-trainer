import { describe, expect, it } from 'vitest'
import type { EngineEvent } from '@/engine'
import type { AnalysisResult, CandidateLine } from '@/engine/engine.types'
import { gameFromPgn } from '@/games/game-import.service'
import { levelById, pickMove, PLAY_LEVELS, scoreToCp } from '@/play/play.levels'
import { createPlayStore } from '@/play/play.store'

function line(uci: string, cp: number, rank = 1): CandidateLine {
  return { multipv: rank, depth: 4, score: { kind: 'cp', cp }, rawScore: { kind: 'cp', value: cp }, pvUci: [uci], pvSan: [] }
}
function mateLine(uci: string, moves: number): CandidateLine {
  return { multipv: 1, depth: 4, score: { kind: 'mate', moves, winner: 'w' }, rawScore: { kind: 'mate', value: moves }, pvUci: [uci], pvSan: [] }
}
function result(lines: CandidateLine[]): AnalysisResult {
  return { searchId: 1, positionKey: 'k', fen: '', turn: 'w', buildId: 'stockfish-19-full-mt', engineName: 'sf', depth: 4, multiPv: lines.length, lines, bestMove: lines[0]?.pvUci[0] ?? null, ponder: null, complete: true }
}

describe('pickMove', () => {
  it('always plays the best line at temperature 0', () => {
    const r = result([line('e2e4', 30), line('a2a3', -200)])
    expect(pickMove(r, levelById('strong'), () => 0.99)).toBe('e2e4')
  })

  it('plays a forced mate in 1-2 from casual upwards', () => {
    const r = result([mateLine('d1h5', 1), line('a2a3', 0, 2)])
    expect(pickMove(r, levelById('casual'), () => 0.999)).toBe('d1h5')
  })

  it('can pick a weaker candidate at low levels, driven by the injected random value', () => {
    const r = result([line('e2e4', 30), line('a2a3', 10, 2), line('h2h3', -10, 3)])
    const beginner = levelById('beginner')
    expect(pickMove(r, beginner, () => 0)).toBe('e2e4')
    expect(pickMove(r, beginner, () => 0.999)).toBe('h2h3')
  })

  it('orders mate scores above any centipawn value', () => {
    expect(scoreToCp({ kind: 'mate', value: 2 })).toBeGreaterThan(scoreToCp({ kind: 'cp', value: 5000 }))
    expect(scoreToCp({ kind: 'mate', value: -2 })).toBeLessThan(scoreToCp({ kind: 'cp', value: -5000 }))
  })

  it('plays the engine bestmove (not PV line 1) on Elo-limited levels', () => {
    const r = { ...result([line('e2e4', 30), line('a2a3', -20, 2)]), bestMove: 'a2a3' }
    expect(pickMove(r, levelById('club'), () => 0)).toBe('a2a3')
    expect(pickMove(r, levelById('strong'), () => 0)).toBe('a2a3')
    expect(pickMove(r, levelById('maximum'), () => 0)).toBe('e2e4')
  })

  it('defines the hybrid levels: approximate targets, calibrated UCI_Elo, then full strength', () => {
    expect(PLAY_LEVELS.map((l) => l.id)).toEqual(['beginner', 'casual', 'club', 'strong', 'maximum'])
    expect(PLAY_LEVELS.map((l) => l.rating.kind)).toEqual(['approximate', 'approximate', 'calibrated', 'calibrated', 'full'])
    for (const level of PLAY_LEVELS) {
      // A calibrated label must come from the engine's own Elo setting, never from a guess.
      if (level.rating.kind === 'calibrated') expect(level.limitElo).toBe(level.rating.elo)
      else expect(level.limitElo).toBeUndefined()
    }
    expect(levelById('beginner').depth).toBeLessThan(levelById('casual').depth ?? 0)
    expect(levelById('club').limitElo).toBeLessThan(levelById('strong').limitElo ?? 0)
  })
})

function fakeEngine() {
  const listeners = new Set<(event: EngineEvent) => void>()
  const requests: { limits: unknown; multiPv: number; moves: readonly string[]; limitElo?: number }[] = []
  const client = {
    name: 'play',
    priority: 4,
    analyze: (request: { limits: unknown; multiPv: number; position: { moves: readonly string[] }; limitElo?: number }) => {
      requests.push({ limits: request.limits, multiPv: request.multiPv, moves: request.position.moves, limitElo: request.limitElo })
      return requests.length
    },
    cancel: () => undefined,
    stop: () => undefined,
    subscribe: (listener: (event: EngineEvent) => void) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getState: () => ({}),
    dispose: () => undefined,
  }
  const engine = {
    getState: () => ({ client: () => client, ensure: () => undefined, retry: () => undefined }),
  }
  const respond = (uci: string): void => {
    for (const listener of [...listeners]) listener({ type: 'analysis', result: result([line(uci, 0)]) })
  }
  return { engine: engine as never, requests, respond }
}

function setup(color: 'w' | 'b') {
  const fake = fakeEngine()
  const store = createPlayStore({ engine: fake.engine, random: () => 0.1, minThinkMs: 0, now: () => new Date('2026-12-07T00:00:00Z') })
  store.getState().setConfig({ color, level: 'club' })
  store.getState().start()
  const wait = () => new Promise((resolve) => setTimeout(resolve, 5))
  return { store, fake, wait }
}

describe('play store', () => {
  it('waits for the user as White, then answers with the engine move', async () => {
    const { store, fake, wait } = setup('w')
    expect(fake.requests).toHaveLength(0)
    expect(store.getState().chess?.getState().tryMove('e2', 'e4')).toBe('moved')
    expect(store.getState().thinking).toBe(true)
    expect(fake.requests[0]).toMatchObject({ multiPv: 1, limits: { movetime: 1500 }, limitElo: 1400, moves: ['e2e4'] })
    fake.respond('e7e5')
    await wait()
    expect(store.getState().thinking).toBe(false)
    expect(store.getState().chess?.getState().snapshot.moves.map((m) => m.san)).toEqual(['e4', 'e5'])
  })

  it('lets the engine open when the user plays Black', () => {
    const { store, fake } = setup('b')
    expect(store.getState().userColor).toBe('b')
    expect(store.getState().thinking).toBe(true)
    expect(fake.requests[0]?.moves).toEqual([])
  })

  it('ignores a result that arrives after the game was abandoned', async () => {
    const { store, fake, wait } = setup('b')
    store.getState().newGame()
    fake.respond('e2e4')
    await wait()
    expect(store.getState().phase).toBe('setup')
    expect(store.getState().chess).toBeNull()
  })

  it('takes back the user move and the reply', async () => {
    const { store, fake, wait } = setup('w')
    store.getState().chess?.getState().tryMove('e2', 'e4')
    fake.respond('e7e5')
    await wait()
    expect(store.getState().takeBack()).toBe(true)
    expect(store.getState().chess?.getState().snapshot.moves).toHaveLength(0)
    expect(store.getState().takeBack()).toBe(false)
  })

  it('takes back only the user move while the engine is thinking', () => {
    const { store } = setup('w')
    store.getState().chess?.getState().tryMove('e2', 'e4')
    expect(store.getState().thinking).toBe(true)
    expect(store.getState().takeBack()).toBe(true)
    expect(store.getState().thinking).toBe(false)
    expect(store.getState().chess?.getState().snapshot.moves).toHaveLength(0)
  })

  it('does not let a Black user take back the engine opening move', () => {
    const { store, fake } = setup('b')
    fake.respond('e2e4')
    return new Promise((resolve) => setTimeout(resolve, 5)).then(() => {
      expect(store.getState().takeBack()).toBe(false)
    })
  })

  it('records a win by checkmate (fool’s mate) for a Black user', async () => {
    const { store, fake, wait } = setup('b')
    fake.respond('f2f3')
    await wait()
    store.getState().chess?.getState().tryMove('e7', 'e5')
    fake.respond('g2g4')
    await wait()
    store.getState().chess?.getState().tryMove('d8', 'h4')
    expect(store.getState().phase).toBe('over')
    expect(store.getState().result).toEqual({ outcome: 'win', end: 'checkmate' })
    const pgn = store.getState().exportPgn()
    expect(pgn).toContain('[Result "0-1"]')
    expect(gameFromPgn(pgn).black.username).toBe('You')
  })

  it('resigning ends the game as a loss and exports a reviewable PGN', () => {
    const { store } = setup('w')
    store.getState().chess?.getState().tryMove('e2', 'e4')
    store.getState().resign()
    expect(store.getState().result).toEqual({ outcome: 'loss', end: 'resign' })
    const pgn = store.getState().exportPgn()
    expect(pgn).toContain('[Result "0-1"]')
    expect(pgn).toContain('[Termination "Resignation"]')
    expect(gameFromPgn(pgn).result).toBe('0-1')
  })
})
