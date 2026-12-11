/** Games sync rules and rows (Phase 7.5.5): union, newer review wins, versions, bounds. */
import { describe, expect, it } from 'vitest'
import { indexOf, planGamesSync, reviewFromRow, reviewRow, savedGameFromRow, savedGameRow, variationFromRow, variationRow } from '@/cloud/games-sync'
import type { ReviewRecords } from '@/review/review.storage'
import { MAX_REVIEWS, createMemoryStorage, createScopedReviewStorage } from '@/review/review.storage'
import { CLASSIFICATION_ALGORITHM_VERSION } from '@/review/review.types'
import { reviewResult, savedGame, storedReview, variationsOf } from './helpers/reviews'

const EMPTY: ReviewRecords = { games: [], reviews: [], variations: [] }

describe('planGamesSync', () => {
  it('pushes everything into an empty account and pulls everything into an empty device', () => {
    const records: ReviewRecords = { games: [savedGame('a', 10)], reviews: [storedReview('a', 10)], variations: [variationsOf('a', 11)] }
    const push = planGamesSync(records, indexOf(EMPTY))
    expect(push.push).toEqual(records)
    expect(push.pull).toEqual({ games: [], reviews: [], variations: [] })
    const pull = planGamesSync(EMPTY, indexOf(records))
    expect(pull.pull).toEqual({ games: ['lichess:a'], reviews: [records.reviews[0]!.cacheKey], variations: ['lichess:a'] })
    expect(pull.push).toEqual(EMPTY)
  })

  it('has nothing to do when both sides match', () => {
    const records: ReviewRecords = { games: [savedGame('a', 10)], reviews: [storedReview('a', 10)], variations: [variationsOf('a', 11)] }
    const plan = planGamesSync(records, indexOf(records))
    expect(plan.pull).toEqual({ games: [], reviews: [], variations: [] })
    expect(plan.push).toEqual(EMPTY)
  })

  it('lets the newer copy of the same analysis win (Reanalyze) and the newest variation edit', () => {
    const local: ReviewRecords = { games: [savedGame('a', 10)], reviews: [storedReview('a', 50)], variations: [variationsOf('a', 5)] }
    const remote = indexOf({ games: [savedGame('a', 10)], reviews: [storedReview('a', 20)], variations: [variationsOf('a', 9)] })
    const plan = planGamesSync(local, remote)
    expect(plan.push.reviews.map((stored) => stored.savedAt)).toEqual([50])
    expect(plan.pull.variations).toEqual(['lichess:a'])
    expect(plan.push.variations).toEqual([])
  })

  it('pulls only the newest reviews the device keeps, so the plan is stable', () => {
    const many = Array.from({ length: MAX_REVIEWS + 10 }, (_, index) => storedReview(`g${index}`, 1000 + index))
    const plan = planGamesSync(EMPTY, indexOf({ games: [], reviews: many, variations: [] }))
    expect(plan.pull.reviews).toHaveLength(MAX_REVIEWS)
    expect(plan.pull.reviews).not.toContain(many[0]!.cacheKey)
    const kept = many.slice(10)
    expect(planGamesSync({ games: [], reviews: kept, variations: [] }, indexOf({ games: [], reviews: many, variations: [] })).pull.reviews).toEqual([])
  })

  it('pulls variations only for games the device has or is pulling', () => {
    expect(planGamesSync(EMPTY, indexOf({ games: [], reviews: [], variations: [variationsOf('x', 1)] })).pull.variations).toEqual([])
  })
})

describe('rows', () => {
  it('round-trip games, reviews and variations', () => {
    const game = savedGame('a', 10)
    const row = savedGameRow(game)
    expect(row.metadata.game).not.toHaveProperty('pgn')
    expect(row.provider).toBe('lichess')
    expect(savedGameFromRow(JSON.parse(JSON.stringify(row)) as never)).toEqual(game)
    const stored = storedReview('a', 1_765_000_000_123)
    const reviewed = reviewRow(stored)
    expect(reviewed).toMatchObject({ engine_name: 'Stockfish 19', engine_build: 'build-1', algorithm_version: CLASSIFICATION_ALGORITHM_VERSION })
    expect(reviewFromRow(JSON.parse(JSON.stringify(reviewed)) as never)).toEqual(stored)
    const value = variationsOf('a', 1_765_000_000_456)
    expect(variationFromRow(JSON.parse(JSON.stringify(variationRow(value))) as never)).toEqual(value)
  })

  it('refuses a review of an analysis version this app does not know, and malformed games', () => {
    const stored = storedReview('a', 10)
    const future = { ...reviewRow(stored), result: reviewResult(stored.gameKey, 80, CLASSIFICATION_ALGORITHM_VERSION + 1) }
    expect(reviewFromRow(future as never)).toBeNull()
    expect(savedGameFromRow({ game_key: 'lichess:a', pgn: 1, metadata: {} } as never)).toBeNull()
    expect(savedGameFromRow({ ...savedGameRow(savedGame('a', 1)), game_key: 'lichess:other' } as never)).toBeNull()
  })
})

describe('local review partitions', () => {
  it('keeps every account’s reviews apart and reports local writes only', async () => {
    let scope: string | null = null
    const storage = createScopedReviewStorage(() => scope, () => createMemoryStorage())
    let writes = 0
    storage.onWrite(() => (writes += 1))
    await storage.putGame(savedGame('guest', 1))
    scope = 'ana'
    expect(await storage.listGames()).toEqual([])
    await storage.importRecords({ games: [savedGame('synced', 2)], reviews: [], variations: [] })
    expect(writes).toBe(1)
    expect((await storage.listGames()).map((saved) => saved.gameKey)).toEqual(['lichess:synced'])
    expect((await storage.of(null).listGames()).map((saved) => saved.gameKey)).toEqual(['lichess:guest'])
  })
})
