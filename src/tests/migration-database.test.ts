// @vitest-environment node
/**
 * The import end to end on a real PostgreSQL (PGlite) with every migration and RLS (Phase 7.5.3).
 * The data port below sends the same rows (cloud.rows.ts) and calls the same merge functions as
 * the Supabase adapter, so the database constraints, policies and merge rules are what is tested.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import type { DataPort } from '@/cloud/auth.port'
import { cardRow } from '@/cloud/cloud.rows'
import type { LocalData } from '@/cloud/migration'
import { planIsEmpty, planMigration, verifyMigration } from '@/cloud/migration'
import { DAY_MS, EMPTY_PROGRESS, applySessions, recordLessonLine } from '@/progress'
import type { TestDatabase } from './helpers/database'
import { createTestDatabase } from './helpers/database'
import { pgliteData } from './helpers/pglite-data'
import { NOW, line, position, result } from './helpers/progress'

const deviceA = (): LocalData => ({
  progress: recordLessonLine(
    applySessions(EMPTY_PROGRESS, [
      result('a1', NOW - 3 * DAY_MS, [position(0, 'first-try'), position(1, 'revealed')], { completedLineIds: [line.id] }),
      result('a2', NOW - 2 * DAY_MS, [position(0, 'first-try'), position(2, 'after-retry', 1)]),
    ]),
    'italian-game',
    line.id,
    NOW - 2 * DAY_MS,
  ),
  settings: { theme: 'light', locale: 'ar', sound: false, backdrop: true },
  chess: { lichess: 'device_a' },
})

/** A second browser with an overlapping but different history (one shared session id). */
const deviceB = (): LocalData => ({
  progress: applySessions(EMPTY_PROGRESS, [
    result('a1', NOW - 3 * DAY_MS, [position(0, 'first-try'), position(1, 'revealed')]),
    result('b1', NOW - DAY_MS, [position(3, 'first-try')]),
  ]),
  settings: { theme: 'dark', locale: 'en', sound: true, backdrop: false },
  chess: { lichess: 'device_b', chesscom: 'device_b_com' },
})

async function migrate(data: DataPort, userId: string, local: LocalData) {
  const before = await data.fetchRemote(userId)
  if (!before.ok) throw new Error(before.error)
  const plan = planMigration(local, before.value)
  const uploaded = await data.upload(userId, plan)
  if (!uploaded.ok) throw new Error(uploaded.error)
  const after = await data.fetchRemote(userId)
  if (!after.ok) throw new Error(after.error)
  return { plan, after: after.value, verified: verifyMigration(plan, after.value) }
}

let t: TestDatabase
let data: DataPort
let alice: string
let bob: string

beforeEach(async () => {
  t = await createTestDatabase()
  data = pgliteData(t)
  alice = await t.createUser('alice@example.test')
  bob = await t.createUser('bob@example.test')
}, 60_000)

describe('import into the database', () => {
  it('uploads every local record, passes every constraint and verifies', async () => {
    const { after, verified } = await migrate(data, alice, deviceA())
    expect(verified).toEqual({ ok: true, missing: 0 })
    expect([...after.sessionIds].sort()).toEqual(['a1', 'a2'])
    expect(Object.keys(after.cards)).toHaveLength(3)
    expect(after.cards).toEqual(deviceA().progress.cards)
    expect(after.lines[`italian-game|${line.id}`]).toEqual({ completions: 1, lastCompletedAt: NOW - 3 * DAY_MS, learnedAt: NOW - 2 * DAY_MS })
    expect(after.settings).toEqual({ theme: 'light', locale: 'ar', sound: false, backdrop: true })
    expect(after.chess).toEqual({ lichess: 'device_a' })
  })

  it('is idempotent: importing again changes nothing and creates no duplicates', async () => {
    await migrate(data, alice, deviceA())
    const snapshot = await t.asOwner('select (select count(*) from public.training_sessions) s, (select count(*) from public.position_cards) c, (select count(*) from public.line_progress) l')
    const again = await migrate(data, alice, deviceA())
    expect(planIsEmpty(again.plan)).toBe(true)
    expect(await t.asOwner('select (select count(*) from public.training_sessions) s, (select count(*) from public.position_cards) c, (select count(*) from public.line_progress) l')).toEqual(snapshot)
  })

  it('merges a second device without losing or duplicating anything', async () => {
    await migrate(data, alice, deviceA())
    const { after, verified } = await migrate(data, alice, deviceB())
    expect(verified.ok).toBe(true)
    expect([...after.sessionIds].sort()).toEqual(['a1', 'a2', 'b1'])
    // Device A reviewed the 1.e4 position twice, device B once: A's card stays.
    const e4 = Object.values(deviceA().progress.cards).find((card) => card.stats.reviews === 2)!
    expect(after.cards[e4.id]!.stats.reviews).toBe(2)
    // Settings and usernames already in the account win; only the missing chess.com name is added.
    expect(after.settings).toEqual({ theme: 'light', locale: 'ar', sound: false, backdrop: true })
    expect(after.chess).toEqual({ lichess: 'device_a', chesscom: 'device_b_com' })
    expect(after.lines[`italian-game|${line.id}`]!.completions).toBe(1)
  })

  it('lets the database refuse a stale card even if a client sends it anyway', async () => {
    await migrate(data, alice, deviceA())
    const stale = Object.values(deviceB().progress.cards)[0]!
    await t.asUser(alice, 'select public.merge_position_cards($1)', [JSON.stringify([cardRow(stale)])])
    const [row] = await t.asOwner<{ reviews: number }>('select reviews from public.position_cards where user_id = $1 and card_id = $2', [alice, stale.id])
    expect(row!.reviews).toBe(2)
  })

  it('keeps accounts apart: an import only ever writes the importing user', async () => {
    await migrate(data, alice, deviceA())
    const bobView = await data.fetchRemote(bob)
    expect(bobView.ok && bobView.value.sessionIds.size + Object.keys(bobView.value.cards).length).toBe(0)
    await migrate(data, bob, deviceB())
    const aliceView = await data.fetchRemote(alice)
    expect(aliceView.ok && [...aliceView.value.sessionIds].sort()).toEqual(['a1', 'a2'])
    expect(aliceView.ok && aliceView.value.chess).toEqual({ lichess: 'device_a' })
  })

  it('keeps the first time a line was read (Learn stage) and never moves it later', async () => {
    const merge = (lines: object[]) => t.asUser(alice, 'select public.merge_line_progress($1)', [JSON.stringify(lines)])
    const read = async () =>
      (await t.asUser<{ at: string | null }>(alice, `select to_char(explored_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as at from public.line_progress where line_key = 'stage-line'`))[0]?.at
    await merge([{ line_key: 'stage-line', completions: 0, explored_at: '2026-12-15T10:00:00Z' }])
    expect(await read()).toBe('2026-12-15T10:00:00Z')
    // A later read from another device changes nothing; an earlier one wins; a row without it keeps it.
    await merge([{ line_key: 'stage-line', completions: 0, explored_at: '2026-12-16T10:00:00Z' }])
    expect(await read()).toBe('2026-12-15T10:00:00Z')
    await merge([{ line_key: 'stage-line', completions: 0, explored_at: '2026-12-14T10:00:00Z' }])
    expect(await read()).toBe('2026-12-14T10:00:00Z')
    await merge([{ line_key: 'stage-line', completions: 2, last_completed_at: '2026-12-16T11:00:00Z' }])
    expect(await read()).toBe('2026-12-14T10:00:00Z')
    // Read back through the data port, as the sync does.
    const view = await data.fetchRemote(alice)
    expect(view.ok && view.value.lines['stage-line']).toMatchObject({ completions: 2, exploredAt: Date.parse('2026-12-14T10:00:00Z') })
  })

  it('refuses the merge functions to anon and oversized batches', async () => {
    await expect(t.asAnon(`select public.merge_position_cards('[]')`)).rejects.toThrow(/permission denied/)
    await expect(t.asAnon(`select public.fill_user_settings('{}', 1)`)).rejects.toThrow(/permission denied/)
    const many = JSON.stringify(Array.from({ length: 501 }, (_, index) => ({ line_key: `k${index}`, completions: 1 })))
    await expect(t.asUser(alice, 'select public.merge_line_progress($1)', [many])).rejects.toThrow(/at most 500/)
  })
})
