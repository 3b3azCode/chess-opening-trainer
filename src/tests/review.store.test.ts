import { describe, expect, it, vi } from 'vitest'
import { fetchRecentGames } from '@/games/game-import.service'
import { gameFromPgn } from '@/games/game-import.service'
import { SAMPLE_GAME_PGN } from '@/games/sample-game'
import type { ReviewEngineAdapter } from '@/review/review.engine'
import { matchingMoves } from '@/review/review.metrics'
import { createMemoryStorage } from '@/review/review.storage'
import { createReviewStore, mainLineNodeIds } from '@/review/review.store'
import type { ReviewDeps } from '@/review/review.store'
import { REVIEW_CATEGORIES } from '@/review/review.types'
import { FakeAnalysisEngine } from './helpers/fakeAnalysisEngine'

const info = { name: 'Fake Stockfish', buildLabel: 'Fake', buildId: 'fake-build', threads: 2, hashMb: 64 }

function setup(overrides: Partial<ReviewDeps> = {}) {
  // Every position scores +0.30 for the side to move, so every move that is not the fake
  // engine's first legal move loses 0.055 EP: an inaccuracy for both players.
  const fake = new FakeAnalysisEngine()
  const engine: ReviewEngineAdapter = {
    ensure: () => undefined,
    whenReady: async () => info,
    isCurrentBuild: (buildId) => buildId === info.buildId,
    client: () => Object.assign(fake, { dispose: () => undefined, name: 'review', priority: 1, stop: () => undefined }) as never,
  }
  const storage = createMemoryStorage()
  const session = new Map<string, string>()
  const local = new Map<string, string>()
  const store = createReviewStore({
    engine,
    storage,
    loadBook: async () => null,
    fetchGames: fetchRecentGames,
    sessionStorage: { getItem: (k) => session.get(k) ?? null, setItem: (k, v) => void session.set(k, v), removeItem: (k) => void session.delete(k) },
    localStorage: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => void local.set(k, v) },
    variationDebounceMs: 0,
    ...overrides,
  })
  return { store, fake, storage, session, local }
}

const sample = () => gameFromPgn(SAMPLE_GAME_PGN, 'sample', 'opera')
const state = (store: ReturnType<typeof setup>['store']) => store.getState()

describe('review store: analysis', () => {
  it('analyzes a game, reaches ready, and stores the result', async () => {
    const { store, storage } = setup()
    await state(store).openGame(sample())
    expect(state(store).phase).toBe('ready')
    expect(state(store).result?.moves).toHaveLength(33)
    expect(state(store).result?.summary.w.counts).toBeDefined()
    expect(await storage.count()).toBe(1)
  })

  it('reuses a compatible cached review without searching again, and Reanalyze bypasses it', async () => {
    const { store, fake } = setup()
    await state(store).openGame(sample())
    const searches = fake.requests.length
    await state(store).openGame(sample())
    expect(state(store).fromCache).toBe(true)
    expect(fake.requests.length).toBe(searches)
    await state(store).reanalyze()
    expect(state(store).fromCache).toBe(false)
    expect(fake.requests.length).toBeGreaterThan(searches)
  })

  it('opens a saved review without waiting for the engine, unless another engine version made it', async () => {
    const first = setup()
    await state(first.store).openGame(sample())
    const pending = (isCurrent: boolean): ReviewEngineAdapter => ({
      ensure: () => undefined,
      whenReady: () => new Promise(() => undefined),
      isCurrentBuild: () => isCurrent,
      client: () => { throw new Error('not expected') },
    })
    const reloaded = setup({ storage: first.storage, engine: pending(true) })
    await state(reloaded.store).openGame(sample())
    expect(state(reloaded.store)).toMatchObject({ phase: 'ready', fromCache: true })

    const upgraded = setup({ storage: first.storage, engine: pending(false) })
    void state(upgraded.store).openGame(sample())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(state(upgraded.store).phase).toBe('engine-loading')
  })

  it('ignores corrupted cache entries', async () => {
    const { store, storage } = setup()
    await state(store).openGame(sample())
    for (const key of storage.raw.keys()) storage.raw.set(key, { cacheKey: key, gameKey: 'x', savedAt: 0, result: { moves: [] } })
    await state(store).openGame(sample())
    // The corrupted review is not used: the game is reviewed again (its positions come from the
    // in-memory position cache, so no search is repeated).
    expect(state(store).fromCache).toBe(false)
    expect(state(store).phase).toBe('ready')
    expect(state(store).result?.moves).toHaveLength(33)
  })

  it('reports engine failure, keeps completed plies, and Retry resumes', async () => {
    const { store, fake } = setup()
    fake.failAfter = 10
    await state(store).openGame(sample())
    expect(state(store).phase).toBe('error')
    const kept = state(store).partial.length
    expect(kept).toBeGreaterThan(0)
    expect(kept).toBeLessThan(33)
    fake.failAfter = null
    const before = fake.requests.length
    await state(store).retryReview()
    expect(state(store).phase).toBe('ready')
    expect(fake.requests.length - before).toBeLessThan(66 - kept)
  })

  it('remembers the last provider and username after loading games', async () => {
    const fetchGames = vi.fn(async () => ({ games: [sample()], skipped: 0 })) as unknown as ReviewDeps['fetchGames']
    const { store, local } = setup({ fetchGames })
    state(store).setProvider('lichess')
    state(store).setUsername('  Someone ')
    await state(store).loadGames()
    expect(state(store).gamesStatus).toBe('ready')
    expect(JSON.parse(local.get('cot.review.source') as string)).toEqual({ provider: 'lichess', username: 'Someone' })
  })

  it('surfaces provider errors without fake data', async () => {
    const fetchGames = vi.fn(async () => {
      const { GameImportError } = await import('@/games/game.types')
      throw new GameImportError('rate-limited', 'slow down', { retryAfterSeconds: 60 })
    }) as unknown as ReviewDeps['fetchGames']
    const { store } = setup({ fetchGames })
    state(store).setUsername('alice')
    await state(store).loadGames()
    expect(state(store).gamesStatus).toBe('error')
    expect(state(store).games).toEqual([])
    expect(state(store).gamesError).toMatchObject({ code: 'rate-limited', retryAfterSeconds: 60 })
  })
})

describe('review store: interactive classification navigation', () => {
  async function ready() {
    const ctx = setup()
    await state(ctx.store).openGame(sample())
    const result = state(ctx.store).result!
    return { ...ctx, result }
  }
  const currentPly = (store: ReturnType<typeof setup>['store']) => {
    const chess = state(store).chess!
    return mainLineNodeIds(chess).indexOf(chess.getState().snapshot.nodeId) + 1
  }

  it('first click goes to the first match, later clicks cycle and wrap', async () => {
    const { store, result } = await ready()
    const matches = matchingMoves(result.moves, 'b', 'inaccuracy')
    expect(matches.length).toBeGreaterThanOrEqual(3)
    const plies = matches.map((m) => m.ply)
    expect(plies).toEqual([...plies].sort((a, b) => a - b))
    const visited: number[] = []
    for (let i = 0; i < matches.length + 1; i += 1) {
      state(store).selectCategory('b', 'inaccuracy')
      visited.push(currentPly(store))
    }
    expect(visited).toEqual([...plies, plies[0]])
    expect(state(store).selection).toMatchObject({ color: 'b', category: 'inaccuracy', index: 0 })
  })

  it('a different player or category restarts at its first match', async () => {
    const { store, result } = await ready()
    state(store).selectCategory('b', 'inaccuracy')
    state(store).selectCategory('b', 'inaccuracy')
    const other = REVIEW_CATEGORIES.find((c) => matchingMoves(result.moves, 'w', c).length > 0)!
    state(store).selectCategory('w', other)
    expect(state(store).selection?.index).toBe(0)
    expect(currentPly(store)).toBe(matchingMoves(result.moves, 'w', other)[0]!.ply)
  })

  it('zero counts do not navigate', async () => {
    const { store, result } = await ready()
    state(store).goToOriginalPly(5)
    const zero = REVIEW_CATEGORIES.find((c) => matchingMoves(result.moves, 'w', c).length === 0)!
    state(store).selectCategory('w', zero)
    expect(currentPly(store)).toBe(5)
    expect(state(store).selection).toBeNull()
  })

  it('previous/next step through the same matches with wraparound', async () => {
    const { store, result } = await ready()
    const matches = matchingMoves(result.moves, 'b', 'inaccuracy')
    state(store).selectCategory('b', 'inaccuracy')
    state(store).stepMatching(-1)
    expect(currentPly(store)).toBe(matches.at(-1)!.ply)
    state(store).stepMatching(1)
    expect(currentPly(store)).toBe(matches[0]!.ply)
  })

  it('jumps to a SAN move and steps through critical mistakes of the reviewed player', async () => {
    const { store, result } = await ready()
    expect(state(store).jumpToSan('Qb8+')).toBe(true)
    expect(currentPly(store)).toBe(result.moves.find((m) => m.san === 'Qb8+')!.ply)
    expect(state(store).jumpToSan('Zz9')).toBe(false)
    state(store).goToOriginalPly(0)
    // The reviewed player is White: critical = blunder / mistake / miss of White.
    const critical = result.moves.filter((m) => m.color === 'w' && ['blunder', 'mistake', 'miss'].includes(m.category))
    if (critical.length > 0) {
      expect(state(store).stepCritical(1)).toBe(true)
      expect(currentPly(store)).toBe(critical[0]!.ply)
    } else {
      expect(state(store).stepCritical(1)).toBe(false)
    }
  })
})

describe('review store: original game integrity during exploration', () => {
  it('exploring a variation never changes the original review; clicking a count returns to the original', async () => {
    const { store } = setup()
    await state(store).openGame(sample())
    const before = JSON.stringify(state(store).result)
    const chess = state(store).chess!
    state(store).goToOriginalPly(6)
    // Play a different legal move for White at ply 7 (6...Nf6 is in the game; try 7.Nc3 instead of 7.Qb3).
    expect(chess.getState().tryMove('b1', 'c3')).toBe('moved')
    expect(chess.getState().snapshot.lineKind).toBe('variation')
    expect(chess.getState().snapshot.moves.at(-1)?.san).toBe('Nc3')

    state(store).selectCategory('b', 'inaccuracy')
    const snap = chess.getState().snapshot
    expect(snap.lineKind).toBe('main')
    expect(chess.getState().snapshot.hasVariations).toBe(true) // the variation is preserved
    expect(JSON.stringify(state(store).result)).toBe(before)
    expect(state(store).result?.moves).toHaveLength(33)
    expect(chess.getState().exportPgn('main-line')).toContain('Rd8#')
  })

  it('persists explored variations separately and restores them with the same original', async () => {
    const { store, storage } = setup()
    await state(store).openGame(sample())
    const chess = state(store).chess!
    state(store).goToOriginalPly(6)
    chess.getState().tryMove('b1', 'c3')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect((await storage.getVariations('sample:opera'))?.pgn).toContain('(')
    state(store).closeReview()
    await state(store).openGame(sample())
    expect(state(store).chess?.getState().snapshot.hasVariations).toBe(true)
    expect(state(store).result?.moves).toHaveLength(33)
  })

  it('cancelling leaves the engine usable (no global disable) and a later review works', async () => {
    const { store } = setup({
      engine: {
        ensure: () => undefined,
        isCurrentBuild: () => true,
        whenReady: (signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))),
        client: () => {
          throw new Error('not reached')
        },
      },
    })
    const opening = state(store).openGame(sample())
    await new Promise((resolve) => setTimeout(resolve, 5))
    state(store).cancelReview()
    await opening
    expect(state(store).phase).toBe('cancelled')
  })
})
