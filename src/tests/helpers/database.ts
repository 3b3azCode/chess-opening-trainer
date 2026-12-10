/**
 * TEST ONLY: a real PostgreSQL (PGlite, in-process WebAssembly) with the Supabase auth shim and
 * every migration of supabase/migrations applied in order, plus helpers to run SQL as a given
 * user (role `authenticated` with that user's JWT claims), as `anon`, or as the owner.
 */
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..')
const MIGRATIONS = path.join(ROOT, 'supabase', 'migrations')

export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith('.sql'))
    .sort()
}

export interface TestDatabase {
  readonly db: PGlite
  /** Creates an auth user (as Supabase Auth would at sign-up) and returns its id. */
  readonly createUser: (email: string, metadata?: Record<string, unknown>) => Promise<string>
  /** Runs one statement as the given user (role authenticated). */
  readonly asUser: <T = Record<string, unknown>>(userId: string, sql: string, params?: unknown[]) => Promise<T[]>
  /** Runs one statement as the anon role (no JWT subject). */
  readonly asAnon: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>
  /** Runs one statement as the database owner (bypasses RLS: test setup and assertions only). */
  readonly asOwner: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>
}

export async function createTestDatabase(): Promise<TestDatabase> {
  const db = new PGlite()
  await db.exec(readFileSync(path.join(ROOT, 'supabase', 'tests', 'auth-shim.sql'), 'utf8'))
  for (const file of migrationFiles()) await db.exec(readFileSync(path.join(MIGRATIONS, file), 'utf8'))

  let counter = 0
  const run = async <T>(role: 'authenticated' | 'anon' | null, claims: string, sql: string, params: unknown[] = []): Promise<T[]> =>
    db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [claims])
      if (role !== null) await tx.exec(`set local role ${role}`)
      const result = await tx.query<T>(sql, params)
      return result.rows
    })

  return {
    db,
    createUser: async (email, metadata = {}) => {
      counter += 1
      const id = `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`
      await db.query('insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, now())', [id, email, JSON.stringify(metadata)])
      return id
    },
    asUser: (userId, sql, params) => run('authenticated', JSON.stringify({ sub: userId, role: 'authenticated' }), sql, params),
    asAnon: (sql, params) => run('anon', JSON.stringify({ role: 'anon' }), sql, params),
    asOwner: (sql, params) => run(null, '', sql, params),
  }
}
