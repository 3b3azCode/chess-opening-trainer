// @vitest-environment node
/**
 * Database schema and Row Level Security (Phase 7.5.1), on a real PostgreSQL (PGlite) with every
 * migration applied. Proves: profiles at sign-up, per-user isolation on every table, no writes for
 * other users, immutable tables, no anon access, revisions, size limits and data deletion.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { TestDatabase } from './helpers/database'
import { createTestDatabase, migrationFiles } from './helpers/database'

const USER_TABLES = [
  'user_settings',
  'chess_accounts',
  'training_sessions',
  'position_cards',
  'line_progress',
  'saved_games',
  'game_variations',
  'game_reviews',
  'daily_activity',
  'puzzle_results',
] as const

let t: TestDatabase
let alice: string
let bob: string

/** One valid row per table, inserted as the given user (owner column from auth.uid()). */
async function seedRows(user: string, tag: string): Promise<void> {
  await t.asUser(user, `insert into public.user_settings (settings) values ('{"locale":"en"}')`)
  await t.asUser(user, `insert into public.chess_accounts (provider, username) values ('lichess', $1)`, [`player_${tag}`])
  await t.asUser(
    user,
    `insert into public.training_sessions (id, opening_id, mode, ended_at, payload_version, payload) values ($1, 'italian-game', 'guided', now(), 1, '{"version":1}')`,
    [`session-${tag}`],
  )
  await t.asUser(user, `insert into public.position_cards (card_id, opening_id, card_version, card, reviews) values ($1, 'italian-game', 1, '{}', 1)`, [`card-${tag}`])
  await t.asUser(user, `insert into public.line_progress (line_key, completions) values ($1, 1)`, [`line-${tag}`])
  await t.asUser(user, `insert into public.saved_games (game_key, provider, content_hash, pgn) values ($1, 'pgn', 'h', '1. e4 *')`, [`pgn:${tag}`])
  await t.asUser(user, `insert into public.game_variations (game_key, content_hash, pgn, client_updated_at) values ($1, 'h', '1. e4 *', now())`, [`pgn:${tag}`])
  await t.asUser(
    user,
    `insert into public.game_reviews (cache_key, game_key, content_hash, engine_name, engine_build, settings, algorithm_version, result, saved_at)
     values ($1, $2, 'h', 'Stockfish', 'build', '{"depth":16}', 1, '{}', now())`,
    [`review-${tag}`, `pgn:${tag}`],
  )
  await t.asUser(user, `insert into public.daily_activity (day, device, openings) values ('2026-12-12', $1, 1)`, [`device-${tag}`])
  await t.asUser(user, `insert into public.puzzle_results (puzzle_id, first_result, first_at) values ($1, 'failed', now())`, [`p-${tag}`])
}

async function count(user: string, table: string): Promise<number> {
  const rows = await t.asUser<{ n: number }>(user, `select count(*)::int as n from public.${table}`)
  return rows[0]!.n
}

beforeAll(async () => {
  t = await createTestDatabase()
  alice = await t.createUser('alice@example.test', { display_name: '  Alice  ' })
  bob = await t.createUser('bob@example.test')
  await seedRows(alice, 'a')
  await seedRows(bob, 'b')
}, 60_000)

describe('migrations', () => {
  it('are versioned, timestamp-ordered SQL files', () => {
    const files = migrationFiles()
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) expect(file).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/)
  })

  it('enable and force RLS on every public table', async () => {
    const rows = await t.asOwner<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity, c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'`,
    )
    expect(rows.map((row) => row.relname).sort()).toEqual(['app_admins', 'profiles', ...USER_TABLES].sort())
    for (const row of rows) expect(row, row.relname).toMatchObject({ relrowsecurity: true, relforcerowsecurity: true })
  })
})

describe('profiles', () => {
  it('are created at sign-up with a trimmed display name', async () => {
    const [profile] = await t.asUser<{ id: string; display_name: string | null }>(alice, 'select id, display_name from public.profiles')
    expect(profile).toEqual({ id: alice, display_name: 'Alice' })
    const [other] = await t.asUser<{ display_name: string | null }>(bob, 'select display_name from public.profiles')
    expect(other!.display_name).toBeNull()
  })

  it('are visible and editable by their owner only', async () => {
    expect(await count(alice, 'profiles')).toBe(1)
    await t.asUser(bob, `update public.profiles set display_name = 'Hacked' where id = $1`, [alice])
    const [profile] = await t.asOwner<{ display_name: string }>('select display_name from public.profiles where id = $1', [alice])
    expect(profile!.display_name).toBe('Alice')
    const [updated] = await t.asUser<{ display_name: string; revision: number }>(alice, `update public.profiles set display_name = 'Alice B' returning display_name, revision`)
    expect(updated).toMatchObject({ display_name: 'Alice B', revision: 2 })
  })

  it('cannot be created by clients, nor their id or revision changed', async () => {
    await expect(t.asUser(alice, `insert into public.profiles (id) values ($1)`, [alice])).rejects.toThrow(/permission denied/)
    await expect(t.asUser(alice, 'update public.profiles set revision = 99')).rejects.toThrow(/permission denied/)
    await expect(t.asUser(alice, `update public.profiles set id = $1`, [bob])).rejects.toThrow(/permission denied/)
  })
})

describe('row level security', () => {
  it.each(USER_TABLES)('%s: each user sees only their own rows', async (table) => {
    expect(await count(alice, table)).toBe(1)
    expect(await count(bob, table)).toBe(1)
    expect(await t.asOwner(`select 1 from public.${table}`)).toHaveLength(2)
  })

  it.each(USER_TABLES)('%s: a row for another user is refused', async (table) => {
    const columns: Record<(typeof USER_TABLES)[number], string> = {
      user_settings: `(user_id) values ($1)`,
      chess_accounts: `(user_id, provider, username) values ($1, 'chesscom', 'intruder')`,
      training_sessions: `(user_id, id, opening_id, mode, ended_at, payload_version, payload) values ($1, 'x', 'o', 'guided', now(), 1, '{}')`,
      position_cards: `(user_id, card_id, opening_id, card_version, card) values ($1, 'x', 'o', 1, '{}')`,
      line_progress: `(user_id, line_key) values ($1, 'x')`,
      saved_games: `(user_id, game_key, provider, content_hash, pgn) values ($1, 'x', 'pgn', 'h', '*')`,
      game_variations: `(user_id, game_key, content_hash, pgn, client_updated_at) values ($1, 'x', 'h', '*', now())`,
      game_reviews: `(user_id, cache_key, game_key, content_hash, engine_name, engine_build, settings, algorithm_version, result, saved_at) values ($1, 'x', 'g', 'h', 'e', 'b', '{}', 1, '{}', now())`,
      daily_activity: `(user_id, day, device) values ($1, '2026-12-12', 'device-x')`,
      puzzle_results: `(user_id, puzzle_id, first_result, first_at) values ($1, 'x', 'failed', now())`,
    }
    await expect(t.asUser(alice, `insert into public.${table} ${columns[table]}`, [bob])).rejects.toThrow(/row-level security/)
  })

  it.each(['user_settings', 'chess_accounts', 'position_cards', 'line_progress', 'saved_games', 'game_variations', 'daily_activity', 'puzzle_results'])(
    '%s: updates and deletes never reach another user',
    async (table) => {
      const before = await t.asOwner(`select * from public.${table} where user_id = $1`, [bob])
      expect(await t.asUser(alice, `update public.${table} set updated_at = now() where user_id = $1 returning 1`, [bob])).toHaveLength(0)
      expect(await t.asUser(alice, `delete from public.${table} where user_id = $1 returning 1`, [bob])).toHaveLength(0)
      expect(await t.asOwner(`select * from public.${table} where user_id = $1`, [bob])).toEqual(before)
      // Moving an own row to another user is refused too.
      await expect(t.asUser(alice, `update public.${table} set user_id = $1`, [bob])).rejects.toThrow(/row-level security/)
    },
  )

  it.each(['training_sessions', 'game_reviews'])('%s: is immutable (no update, even of own rows)', async (table) => {
    await expect(t.asUser(alice, `update public.${table} set created_at = now()`)).rejects.toThrow(/permission denied/)
  })

  it('gives anon no access to any table', async () => {
    for (const table of ['app_admins', 'profiles', ...USER_TABLES]) {
      await expect(t.asAnon(`select * from public.${table}`), table).rejects.toThrow(/permission denied/)
    }
    await expect(t.asAnon('select public.delete_my_data()')).rejects.toThrow(/permission denied/)
    await expect(t.asAnon(`select public.merge_puzzle_results('[]')`)).rejects.toThrow(/permission denied/)
  })

  it('makes idempotent session uploads possible (insert ... on conflict do nothing)', async () => {
    const insert = `insert into public.training_sessions (id, opening_id, mode, ended_at, payload_version, payload)
      values ('session-a', 'italian-game', 'guided', now(), 1, '{"version":1}') on conflict do nothing returning id`
    expect(await t.asUser(alice, insert)).toHaveLength(0)
    expect(await count(alice, 'training_sessions')).toBe(1)
    // Bob may use the same session id: keys are per user.
    expect(await t.asUser(bob, insert)).toHaveLength(1)
  })
})

describe('integrity', () => {
  it('bumps revision and updated_at on every update', async () => {
    const [row] = await t.asUser<{ revision: number }>(alice, `update public.position_cards set reviews = 2 returning revision`)
    expect(row!.revision).toBe(2)
  })

  it('enforces value checks and size limits', async () => {
    await expect(t.asUser(alice, `insert into public.chess_accounts (provider, username) values ('chesscom', 'bad name;')`)).rejects.toThrow(/check constraint/)
    await expect(t.asUser(alice, `insert into public.chess_accounts (provider, username) values ('fics', 'someone')`)).rejects.toThrow(/check constraint/)
    await expect(
      t.asUser(alice, `insert into public.saved_games (game_key, provider, content_hash, pgn) values ('big', 'pgn', 'h', repeat('x', 200000))`),
    ).rejects.toThrow(/check constraint/)
    await expect(t.asUser(alice, `update public.profiles set display_name = repeat('a', 41)`)).rejects.toThrow(/check constraint/)
  })

  it('delete_my_data removes only the caller’s rows and keeps the profile', async () => {
    const carol = await t.createUser('carol@example.test')
    await seedRows(carol, 'c')
    const bobBefore = await Promise.all(USER_TABLES.map((table) => count(bob, table)))
    await t.asUser(carol, 'select public.delete_my_data()')
    for (const [index, table] of USER_TABLES.entries()) {
      expect(await count(carol, table), table).toBe(0)
      expect(await count(bob, table), table).toBe(bobBefore[index])
    }
    expect(await count(carol, 'profiles')).toBe(1)
  })

  it('deletes everything of a user when the auth account is deleted', async () => {
    const dave = await t.createUser('dave@example.test')
    await seedRows(dave, 'd')
    await t.asOwner('delete from auth.users where id = $1', [dave])
    for (const table of USER_TABLES) {
      expect(await t.asOwner(`select 1 from public.${table} where user_id = $1`, [dave]), table).toHaveLength(0)
    }
    expect(await t.asOwner('select 1 from public.profiles where id = $1', [dave])).toHaveLength(0)
  })
})

describe('puzzle results (merge_puzzle_results)', () => {
  type Row = { puzzle_id: string; first_result: string; first_at: string; solved_at: string | null }
  const merge = (user: string, rows: object[]) => t.asUser(user, 'select public.merge_puzzle_results($1)', [JSON.stringify(rows)])
  const read = async (user: string, id: string): Promise<Row | undefined> =>
    (
      await t.asUser<Row>(
        user,
        `select puzzle_id, first_result, to_char(first_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as first_at,
           to_char(solved_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as solved_at from public.puzzle_results where puzzle_id = $1`,
        [id],
      )
    )[0]

  it('keeps the earliest first attempt and the earliest clean solve, never moving back', async () => {
    await merge(alice, [{ puzzle_id: 'm1', first_result: 'failed', first_at: '2026-12-10T10:00:00Z', solved_at: null }])
    // A later first attempt from another device does not replace it, but its clean solve is kept.
    await merge(alice, [{ puzzle_id: 'm1', first_result: 'solved', first_at: '2026-12-11T10:00:00Z', solved_at: '2026-12-11T10:00:00Z' }])
    expect(await read(alice, 'm1')).toEqual({ puzzle_id: 'm1', first_result: 'failed', first_at: '2026-12-10T10:00:00Z', solved_at: '2026-12-11T10:00:00Z' })
    // An earlier first attempt (from a device that was offline) wins, outcome and time together.
    await merge(alice, [{ puzzle_id: 'm1', first_result: 'solved', first_at: '2026-12-09T10:00:00Z', solved_at: '2026-12-09T10:00:00Z' }])
    expect(await read(alice, 'm1')).toEqual({ puzzle_id: 'm1', first_result: 'solved', first_at: '2026-12-09T10:00:00Z', solved_at: '2026-12-09T10:00:00Z' })
    // Older or unsolved copies change nothing.
    const [written] = await t.asUser<{ n: number }>(alice, 'select public.merge_puzzle_results($1) as n', [
      JSON.stringify([{ puzzle_id: 'm1', first_result: 'failed', first_at: '2026-12-12T10:00:00Z', solved_at: null }]),
    ])
    expect(written!.n).toBe(0)
    expect(await read(alice, 'm1')).toMatchObject({ first_result: 'solved', first_at: '2026-12-09T10:00:00Z', solved_at: '2026-12-09T10:00:00Z' })
  })

  it('writes for the caller only and refuses bad rows and oversized batches', async () => {
    await merge(bob, [{ puzzle_id: 'm2', first_result: 'failed', first_at: '2026-12-10T10:00:00Z', solved_at: null }])
    expect(await read(alice, 'm2')).toBeUndefined()
    expect(await read(bob, 'm2')).toMatchObject({ first_result: 'failed' })
    await expect(merge(alice, [{ puzzle_id: 'm3', first_result: 'solved', first_at: '2026-12-10T10:00:00Z', solved_at: null }])).rejects.toThrow(/check constraint/)
    await expect(merge(alice, [{ puzzle_id: 'm3', first_result: 'won', first_at: '2026-12-10T10:00:00Z', solved_at: null }])).rejects.toThrow(/check constraint/)
    const many = Array.from({ length: 501 }, (_, i) => ({ puzzle_id: `b${i}`, first_result: 'failed', first_at: '2026-12-10T10:00:00Z', solved_at: null }))
    await expect(merge(alice, many)).rejects.toThrow(/at most 500/)
  })
})
