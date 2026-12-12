// @vitest-environment node
/**
 * Daily usage and the admin reports (Phase 10.1) on a real PostgreSQL: who may read them, what they
 * contain, and that the numbers add up.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { dayFromRow, overviewFromJson, userPageFromRows } from '@/cloud/admin'
import type { TestDatabase } from './helpers/database'
import { createTestDatabase } from './helpers/database'

const CALLS = ['admin_overview()', 'admin_daily(7)', 'admin_users()'] as const

let t: TestDatabase
let admin: string
let ana: string
let ben: string

const usage = (user: string, rows: object[]) => t.asUser(user, 'select public.merge_daily_activity($1)', [JSON.stringify(rows)])
const dayOf = async (offset: number): Promise<string> =>
  (await t.asOwner<{ day: string }>(`select ((now() at time zone 'UTC')::date - $1::int)::text as day`, [offset]))[0]!.day
const sessionOn = (user: string, id: string, daysAgo: number) =>
  t.asUser(
    user,
    `insert into public.training_sessions (id, opening_id, mode, ended_at, payload_version, payload) values ($1, 'italian-game', 'guided', now() - make_interval(days => $2), 1, '{}')`,
    [id, daysAgo],
  )

beforeAll(async () => {
  t = await createTestDatabase()
  admin = await t.createUser('owner@example.test')
  ana = await t.createUser('Ana@example.test', { display_name: 'Ana' })
  ben = await t.createUser('ben_1@example.test')
  await t.asOwner('insert into public.app_admins (user_id) values ($1)', [admin])
  await t.asOwner(`update auth.users set created_at = now() - interval '40 days'`)
  await t.asOwner(`update auth.users set created_at = now() where id = $1`, [ben])
}, 60_000)

describe('access', () => {
  it('is refused to every account that is not an admin, and to visitors', async () => {
    for (const call of CALLS) {
      await expect(t.asUser(ana, `select * from public.${call}`), call).rejects.toThrow(/admin only/)
      await expect(t.asAnon(`select * from public.${call}`), call).rejects.toThrow(/permission denied/)
      await expect(t.asUser(admin, `select * from public.${call}`), call).resolves.toBeDefined()
    }
    expect(await t.asUser(ana, 'select public.is_admin() as yes')).toEqual([{ yes: false }])
    expect(await t.asUser(admin, 'select public.is_admin() as yes')).toEqual([{ yes: true }])
    await expect(t.asAnon('select public.is_admin()')).rejects.toThrow(/permission denied/)
  })

  it('cannot be taken by a user: the admin list is closed to the app, even to admins', async () => {
    for (const user of [ana, admin]) {
      await expect(t.asUser(user, 'select * from public.app_admins')).rejects.toThrow(/permission denied/)
      await expect(t.asUser(user, 'insert into public.app_admins (user_id) values ($1)', [ana])).rejects.toThrow(/permission denied/)
      await expect(t.asUser(user, 'delete from public.app_admins')).rejects.toThrow(/permission denied/)
    }
  })

  it('keeps the internal helpers unreachable, and an admin still reads only own rows directly', async () => {
    for (const user of [ana, admin]) {
      await expect(t.asUser(user, `select * from private.user_days('UTC')`)).rejects.toThrow(/permission denied/)
      await expect(t.asUser(user, 'select * from auth.users')).rejects.toThrow(/permission denied/)
    }
    await usage(ana, [{ day: await dayOf(0), device: 'ana-laptop', visits: 1 }])
    expect(await t.asUser(admin, 'select * from public.daily_activity')).toHaveLength(0)
  })

  it('never returns a password hash', async () => {
    for (const call of CALLS) expect(JSON.stringify(await t.asUser(admin, `select * from public.${call}`))).not.toContain('secret-hash')
  })
})

describe('daily usage', () => {
  it('never counts a repeated or older upload twice, and adds up devices', async () => {
    const day = await dayOf(0)
    await usage(ana, [{ day, device: 'ana-laptop', visits: 2, openings: 3 }])
    await usage(ana, [{ day, device: 'ana-laptop', visits: 2, openings: 3 }])
    await usage(ana, [{ day, device: 'ana-laptop', visits: 1, openings: 1, games: 1 }])
    await usage(ana, [{ day, device: 'ana-phone', visits: 1, openings: 2 }])
    expect(await t.asUser(ana, 'select sum(visits)::int as visits, sum(openings)::int as openings, sum(games)::int as games from public.daily_activity')).toEqual([{ visits: 3, openings: 5, games: 1 }])
  })

  it('ignores days of a wrong clock and refuses bad input', async () => {
    await usage(ben, [{ day: '2031-01-01', device: 'ben-laptop', visits: 1 }, { day: '1999-01-01', device: 'ben-laptop', visits: 1 }])
    expect(await t.asUser(ben, 'select 1 from public.daily_activity')).toHaveLength(0)
    const day = await dayOf(0)
    await expect(usage(ben, [{ day, device: 'x', visits: 1 }])).rejects.toThrow(/check constraint/)
    await expect(usage(ben, [{ day, device: 'ben-laptop', visits: -1 }])).rejects.toThrow(/check constraint/)
    await expect(usage(ben, Array.from({ length: 101 }, () => ({ day, device: 'ben-laptop' })))).rejects.toThrow(/at most 100/)
    await expect(t.asAnon(`select public.merge_daily_activity('[]')`)).rejects.toThrow(/permission denied/)
  })
})

describe('reports', () => {
  beforeAll(async () => {
    // Ana trained before usage was recorded (2 sessions, 10 days ago) and once today, which the log already has.
    await sessionOn(ana, 'old-1', 10)
    await sessionOn(ana, 'old-2', 10)
    await sessionOn(ana, 'today', 0)
    await usage(ana, [{ day: await dayOf(0), device: 'ana-laptop', trainings: 1 }])
    // Ben only opened the app yesterday.
    await usage(ben, [{ day: await dayOf(1), device: 'ben-laptop', visits: 4 }])
  })

  it('overview counts people and actions, with older sessions and without double counting', async () => {
    const [row] = await t.asUser<{ o: unknown }>(admin, 'select public.admin_overview() as o')
    expect(row!.o).toEqual({
      today: await dayOf(0),
      users: { total: 3, confirmed: 3, newToday: 1, new7: 1, new30: 1 },
      active: { today: 1, last7: 1, last30: 1, visitorsToday: 1 },
      totals: { visits: 7, openings: 5, trainings: 3, games: 1, analyses: 0 },
    })
  })

  it('daily lists every day once, oldest first, empty days as zero', async () => {
    const rows = await t.asUser<Record<string, unknown>>(
      admin,
      'select day::text, signups::int, visitors::int, active::int, visits::int, trainings::int from public.admin_daily(12)',
    )
    expect(rows).toHaveLength(12)
    expect(rows.at(-1)).toEqual({ day: await dayOf(0), signups: 1, visitors: 1, active: 1, visits: 3, trainings: 1 })
    expect(rows.at(-2)).toEqual({ day: await dayOf(1), signups: 0, visitors: 1, active: 0, visits: 4, trainings: 0 })
    expect(rows.at(-11)).toMatchObject({ day: await dayOf(10), active: 1, trainings: 2 })
    expect(rows[0]).toMatchObject({ visitors: 0, visits: 0 })
    await expect(t.asUser(admin, 'select * from public.admin_daily(9999)')).rejects.toThrow(/between 1 and 365/)
  })

  it('users can be searched, sorted and paged', async () => {
    const list = (args: string) => t.asUser<{ email: string; matches: number }>(admin, `select email, matches::int from public.admin_users(${args})`)
    expect((await list('')).map((row) => row.email)).toEqual(['Ana@example.test', 'ben_1@example.test', 'owner@example.test'])
    expect((await list(`sort => 'newest'`))[0]!.email).toBe('ben_1@example.test')
    expect((await list(`search => ' ANA '`)).map((row) => row.email)).toEqual(['Ana@example.test'])
    // "_" and "%" are ordinary characters, not wildcards.
    expect(await list(`search => 'ben_1'`)).toHaveLength(1)
    expect(await list(`search => '%'`)).toHaveLength(0)
    expect(await list(`sort => 'email', page_size => 1, page_offset => 1`)).toEqual([{ email: 'ben_1@example.test', matches: 3 }])
    await expect(list(`sort => 'password'`)).rejects.toThrow(/invalid sort/)
    const [row] = await t.asUser<Record<string, unknown>>(
      admin,
      `select display_name, confirmed, last_day::text, active_days::int, openings::int, trainings::int from public.admin_users('ana')`,
    )
    expect(row).toEqual({ display_name: 'Ana', confirmed: true, last_day: await dayOf(0), active_days: 2, openings: 5, trainings: 3 })
  })

  it('are read correctly by the app, in the JSON form the API sends', async () => {
    const json = async (call: string) => (await t.asUser<{ row: Record<string, unknown> }>(admin, `select to_jsonb(r) as row from public.${call} r`)).map(({ row }) => row)
    const [overview] = await t.asUser<{ o: unknown }>(admin, 'select public.admin_overview() as o')
    expect(overviewFromJson(overview!.o)).toMatchObject({ users: { total: 3, newToday: 1 }, active: { today: 1, visitorsToday: 1 }, totals: { visits: 7, trainings: 3 } })
    const days = (await json('admin_daily(2)')).map(dayFromRow)
    expect(days[0]).toEqual({ day: await dayOf(1), signups: 0, visitors: 1, active: 0, visits: 4, openings: 0, trainings: 0, games: 0, analyses: 0 })
    const { users, matches } = userPageFromRows(await json(`admin_users(search => 'ana')`))
    expect(matches).toBe(1)
    expect(users[0]).toMatchObject({ id: ana, email: 'Ana@example.test', displayName: 'Ana', confirmed: true, lastDay: await dayOf(0), activeDays: 2, openings: 5 })
    expect(Math.abs(Date.now() - users[0]!.createdAt - 40 * 86_400_000)).toBeLessThan(3_700_000)
    expect(userPageFromRows([])).toEqual({ users: [], matches: 0 })
  })

  it('lose an account that is deleted, and an admin who is deleted loses the access', async () => {
    await t.asOwner('delete from auth.users where id = $1', [ana])
    const [row] = await t.asUser<{ total: string }>(admin, `select public.admin_overview() -> 'users' ->> 'total' as total`)
    expect(row!.total).toBe('2')
    await t.asOwner('delete from auth.users where id = $1', [admin])
    expect(await t.asOwner('select 1 from public.app_admins')).toHaveLength(0)
  })
})
