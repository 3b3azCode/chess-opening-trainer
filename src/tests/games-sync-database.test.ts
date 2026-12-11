// @vitest-environment node
/**
 * Reviewed games, analysis cache and variations synced through a real PostgreSQL (PGlite) with
 * every migration and RLS (Phase 7.5.5). Each device is a memory review storage; a round is the
 * same index / plan / fetch / import / push the sync store runs.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import type { DataPort } from '@/cloud/auth.port'
import { keysEmpty, planGamesSync, recordsEmpty, reviewRow } from '@/cloud/games-sync'
import type { ReviewStorage } from '@/review/review.storage'
import { createMemoryStorage } from '@/review/review.storage'
import type { TestDatabase } from './helpers/database'
import { createTestDatabase } from './helpers/database'
import { pgliteData } from './helpers/pglite-data'
import { savedGame, storedReview, variationsOf } from './helpers/reviews'

async function round(data: DataPort, userId: string, device: ReviewStorage): Promise<void> {
  const local = await device.exportRecords()
  const index = await data.fetchGameIndex(userId)
  if (!index.ok) throw new Error(index.error)
  const plan = planGamesSync(local, index.value)
  if (!keysEmpty(plan.pull)) {
    const fetched = await data.fetchGameRecords(userId, plan.pull)
    if (!fetched.ok) throw new Error(fetched.error)
    await device.importRecords(fetched.value)
  }
  if (!recordsEmpty(plan.push)) {
    const pushed = await data.pushGameRecords(userId, plan.push)
    if (!pushed.ok) throw new Error(pushed.error)
  }
}

let t: TestDatabase
let data: DataPort
let ana: string
let ben: string

beforeEach(async () => {
  t = await createTestDatabase()
  data = pgliteData(t)
  ana = await t.createUser('ana@example.test')
  ben = await t.createUser('ben@example.test')
}, 60_000)

describe('games sync on the database', () => {
  it('moves a reviewed game, its review and variations to another device', async () => {
    const laptop = createMemoryStorage()
    await laptop.importRecords({ games: [savedGame('a', 1_765_000_000_000)], reviews: [storedReview('a', 1_765_000_000_100)], variations: [variationsOf('a', 1_765_000_000_200)] })
    await round(data, ana, laptop)
    const phone = createMemoryStorage()
    await round(data, ana, phone)
    expect(await phone.exportRecords()).toEqual(await laptop.exportRecords())
    expect((await phone.listReviewed()).get('lichess:a')?.accuracy).toEqual({ w: 80, b: 70 })
    // A second round on either device changes nothing.
    const index = await data.fetchGameIndex(ana)
    const plan = index.ok ? planGamesSync(await phone.exportRecords(), index.value) : null
    expect(plan !== null && keysEmpty(plan.pull) && recordsEmpty(plan.push)).toBe(true)
  })

  it('replaces a review only with a newer analysis of the same identity', async () => {
    const laptop = createMemoryStorage()
    await laptop.importRecords({ games: [savedGame('a', 1)], reviews: [storedReview('a', 1_765_000_000_000, 60)], variations: [] })
    await round(data, ana, laptop)
    // Reanalyze on the phone: same cache key, newer result.
    const phone = createMemoryStorage()
    await round(data, ana, phone)
    await phone.importRecords({ games: [], reviews: [storedReview('a', 1_765_000_500_000, 90)], variations: [] })
    await round(data, ana, phone)
    await round(data, ana, laptop)
    expect((await laptop.listReviewed()).get('lichess:a')?.accuracy.w).toBe(90)
    // An older copy sent directly is refused by the database.
    await t.asUser(ana, 'select public.put_game_reviews($1)', [JSON.stringify([reviewRow(storedReview('a', 1_765_000_000_000, 10))])])
    const rows = await t.asOwner<{ count: number; w: number }>(`select count(*)::int as count, max((result->'summary'->'w'->>'accuracy')::float8) as w from public.game_reviews where user_id = $1`, [ana])
    expect(rows[0]).toEqual({ count: 1, w: 90 })
  })

  it('keeps the newest variation edit', async () => {
    await data.pushGameRecords(ana, { games: [savedGame('a', 1)], reviews: [], variations: [variationsOf('a', 1_765_000_000_500, 'newer')] })
    await data.pushGameRecords(ana, { games: [], reviews: [], variations: [variationsOf('a', 1_765_000_000_100, 'older')] })
    const [row] = await t.asOwner<{ pgn: string }>('select pgn from public.game_variations where user_id = $1', [ana])
    expect(row?.pgn).toBe('newer')
  })

  it('keeps accounts apart and refuses anon and oversized batches', async () => {
    await data.pushGameRecords(ana, { games: [savedGame('a', 1)], reviews: [storedReview('a', 1_765_000_000_000)], variations: [variationsOf('a', 1_765_000_000_000)] })
    const bens = await data.fetchGameIndex(ben)
    expect(bens.ok && bens.value).toEqual({ games: {}, reviews: {}, variations: {} })
    const stolen = await data.fetchGameRecords(ben, { games: ['lichess:a'], reviews: [storedReview('a', 1).cacheKey], variations: ['lichess:a'] })
    expect(stolen.ok && stolen.value).toEqual({ games: [], reviews: [], variations: [] })
    await expect(t.asAnon(`select public.put_game_reviews('[]')`)).rejects.toThrow(/permission denied/)
    await expect(t.asAnon(`select public.merge_game_variations('[]')`)).rejects.toThrow(/permission denied/)
    const many = JSON.stringify(Array.from({ length: 11 }, (_, index) => reviewRow(storedReview(`g${index}`, 1_765_000_000_000))))
    await expect(t.asUser(ana, 'select public.put_game_reviews($1)', [many])).rejects.toThrow(/at most 10/)
  })
})
