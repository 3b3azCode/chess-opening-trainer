/**
 * Supabase implementations of the auth and profile ports. Errors are mapped to AuthErrorCode by
 * their documented `code`; nothing from the server is shown to the user verbatim.
 */
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { AuthErrorCode, AuthEventKind, AuthPort, AuthResult, AuthUser, ChessAccounts, ChessProvider, CloudPorts, DataPort, ProfilePort } from './auth.port'
import type { AdminPort } from './admin'
import { dayFromRow, overviewFromJson, userPageFromRows } from './admin'
import { PROGRESS_RESET_FIELD, cardFromRow, cardRow, chessFromRows, lineFromRow, lineRow, progressResetFromRow, sessionRow, settingsFromRow, settingsStampsFromRow, summaryFromRow } from './cloud.rows'
import type { RemoteLine } from './migration'
import { reviewFromRow, reviewRow, savedGameFromRow, savedGameRow, timeOf, variationFromRow, variationRow } from './games-sync'
import { puzzleFromRow, puzzleRow } from './puzzles-sync'
import type { PuzzleRecord } from '@/puzzles/puzzle.progress'
import type { SavedGame, StoredReview, StoredVariations } from '@/review/review.storage'
import type { PositionCard, SessionSummary } from '@/progress/progress.types'
import { authFail, authOk } from './auth.port'

const CODES: Readonly<Record<string, AuthErrorCode>> = {
  invalid_credentials: 'invalid-credentials',
  email_not_confirmed: 'email-not-confirmed',
  weak_password: 'weak-password',
  same_password: 'same-password',
  reauthentication_needed: 'reauthentication-needed',
  over_request_rate_limit: 'rate-limited',
  over_email_send_rate_limit: 'rate-limited',
  email_address_invalid: 'invalid-email',
  validation_failed: 'invalid-email',
  signup_disabled: 'signup-disabled',
  email_provider_disabled: 'signup-disabled',
  otp_expired: 'link-expired',
  flow_state_expired: 'link-expired',
  flow_state_not_found: 'link-expired',
  bad_code_verifier: 'link-expired',
  session_not_found: 'session-missing',
  session_expired: 'session-missing',
}

export function mapAuthError(error: unknown): AuthErrorCode {
  if (isAuthRetryableFetchError(error)) return 'network'
  if (isAuthError(error)) {
    const code = error.code === undefined ? undefined : CODES[error.code]
    if (code !== undefined) return code
    if (error.status === 429) return 'rate-limited'
    if (error.name === 'AuthSessionMissingError') return 'session-missing'
    return 'unknown'
  }
  if (error instanceof TypeError) return 'network'
  return 'unknown'
}

function toUser(user: User | null | undefined): AuthUser | null {
  if (user === null || user === undefined) return null
  return { id: user.id, email: user.email ?? '', emailConfirmed: user.email_confirmed_at !== undefined && user.email_confirmed_at !== null }
}

const EVENTS: Readonly<Record<string, AuthEventKind>> = {
  INITIAL_SESSION: 'signed-in',
  SIGNED_IN: 'signed-in',
  TOKEN_REFRESHED: 'signed-in',
  SIGNED_OUT: 'signed-out',
  PASSWORD_RECOVERY: 'password-recovery',
  USER_UPDATED: 'user-updated',
}

async function attempt<T>(run: () => Promise<{ error: unknown } & T>): Promise<AuthResult<T>> {
  try {
    const result = await run()
    if (result.error !== null && result.error !== undefined) return authFail(mapAuthError(result.error))
    return authOk(result)
  } catch (error) {
    return authFail(mapAuthError(error))
  }
}

export function supabaseAuth(client: SupabaseClient): AuthPort {
  return {
    getUser: async () => {
      // getSession reads the local session (and waits for a URL code exchange); no network call.
      const { data } = await client.auth.getSession()
      return toUser(data.session?.user)
    },
    onChange: (listener) => {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        const kind = EVENTS[event]
        if (kind === undefined) return
        const user = toUser(session?.user)
        // INITIAL_SESSION without a session is a guest start, not a sign-in.
        listener(kind === 'signed-in' && user === null ? 'signed-out' : kind, user)
      })
      return () => data.subscription.unsubscribe()
    },
    signUp: async ({ email, password, displayName, redirectTo }) => {
      const result = await attempt(() =>
        client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo, data: displayName === null ? {} : { display_name: displayName } } }),
      )
      if (!result.ok) return result
      return authOk({ needsConfirmation: result.value.data.session === null })
    },
    signIn: async (email, password) => {
      const result = await attempt(() => client.auth.signInWithPassword({ email: email.trim(), password }))
      if (!result.ok) return result
      const user = toUser(result.value.data.user)
      return user === null ? authFail('unknown') : authOk(user)
    },
    signOut: async () => {
      const result = await attempt(() => client.auth.signOut({ scope: 'local' }))
      return result.ok ? authOk(null) : result
    },
    resendConfirmation: async (email, redirectTo) => {
      const result = await attempt(() => client.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: redirectTo } }))
      return result.ok ? authOk(null) : result
    },
    sendPasswordReset: async (email, redirectTo) => {
      const result = await attempt(() => client.auth.resetPasswordForEmail(email.trim(), { redirectTo }))
      // Only transport problems are reported; "no such user" is never revealed.
      if (!result.ok && (result.error === 'rate-limited' || result.error === 'network' || result.error === 'invalid-email')) return result
      return authOk(null)
    },
    updatePassword: async (password) => {
      const result = await attempt(() => client.auth.updateUser({ password }))
      return result.ok ? authOk(null) : result
    },
  }
}

interface ChessRow {
  readonly provider: ChessProvider
  readonly username: string
}

function accountsOf(rows: readonly ChessRow[]): ChessAccounts {
  const accounts: Partial<Record<ChessProvider, string>> = {}
  for (const row of rows) accounts[row.provider] = row.username
  return accounts
}

/** PostgREST errors are not auth errors: network failures surface as TypeError, the rest as unknown. */
function dataError(error: unknown): AuthErrorCode {
  if (error instanceof TypeError) return 'network'
  const message = typeof error === 'object' && error !== null && 'message' in error ? String((error as { message: unknown }).message) : ''
  return /fetch|network/i.test(message) ? 'network' : 'unknown'
}

export function supabaseProfile(client: SupabaseClient): ProfilePort {
  const getChessAccounts: ProfilePort['getChessAccounts'] = async (userId) => {
    try {
      const { data, error } = await client.from('chess_accounts').select('provider, username').eq('user_id', userId)
      if (error !== null) return authFail(dataError(error))
      return authOk(accountsOf((data ?? []) as ChessRow[]))
    } catch (error) {
      return authFail(dataError(error))
    }
  }
  return {
    getProfile: async (userId) => {
      try {
        const { data, error } = await client.from('profiles').select('display_name').eq('id', userId).maybeSingle()
        if (error !== null) return authFail(dataError(error))
        return authOk({ displayName: (data as { display_name: string | null } | null)?.display_name ?? null })
      } catch (error) {
        return authFail(dataError(error))
      }
    },
    updateDisplayName: async (userId, displayName) => {
      try {
        const { data, error } = await client.from('profiles').update({ display_name: displayName }).eq('id', userId).select('display_name').single()
        if (error !== null) return authFail(dataError(error))
        return authOk({ displayName: (data as { display_name: string | null }).display_name })
      } catch (error) {
        return authFail(dataError(error))
      }
    },
    getChessAccounts,
    setChessAccount: async (userId, provider, username) => {
      try {
        const { error } =
          username === null
            ? await client.from('chess_accounts').delete().eq('user_id', userId).eq('provider', provider)
            : await client.from('chess_accounts').upsert({ user_id: userId, provider, username }, { onConflict: 'user_id,provider' })
        if (error !== null) return authFail(dataError(error))
      } catch (error) {
        return authFail(dataError(error))
      }
      return getChessAccounts(userId)
    },
  }
}

const PAGE = 1000
const BATCH = 200

class DataError extends Error {
  constructor(readonly code: AuthErrorCode) {
    super(code)
  }
}

function check<T>(result: { data: T; error: unknown }): T {
  if (result.error !== null && result.error !== undefined) throw new DataError(dataError(result.error))
  return result.data
}

function chunks<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size))
  return out
}

export function supabaseData(client: SupabaseClient): DataPort {
  /** Reads every row of the user's table, a page at a time (PostgREST caps one response). */
  const selectAll = async <T>(table: string, columns: string, userId: string): Promise<T[]> => {
    const rows: T[] = []
    for (let from = 0; ; from += PAGE) {
      const page = check(await client.from(table).select(columns).eq('user_id', userId).range(from, from + PAGE - 1)) as T[] | null
      rows.push(...(page ?? []))
      if ((page?.length ?? 0) < PAGE) return rows
    }
  }
  type LineRowIn = { line_key: string; completions: number; last_completed_at: string | null; learned_at: string | null; explored_at?: string | null }
  /** Line progress with the LEARN stage (schema v7); an older database (42703: no such column) is read without it. */
  const selectLines = async (userId: string): Promise<LineRowIn[]> => {
    const probe = await client.from('line_progress').select('explored_at').eq('user_id', userId).limit(1)
    const hasStage = !(probe.error !== null && (probe.error as { code?: unknown }).code === '42703')
    return selectAll<LineRowIn>('line_progress', hasStage ? 'line_key, completions, last_completed_at, learned_at, explored_at' : 'line_key, completions, last_completed_at, learned_at', userId)
  }
  return {
    fetchRemote: async (userId) => {
      try {
        const [sessions, cardRows, lineRows, settingsRows, chessRows] = await Promise.all([
          selectAll<{ id: string; payload_version: number; payload: unknown }>('training_sessions', 'id, payload_version, payload', userId),
          selectAll<{ card_id: string; card_version: number; card: unknown }>('position_cards', 'card_id, card_version, card', userId),
          selectLines(userId),
          selectAll<{ settings: unknown; field_updated_at: unknown }>('user_settings', 'settings, field_updated_at', userId),
          selectAll<{ provider: string; username: string }>('chess_accounts', 'provider, username', userId),
        ])
        const cards: Record<string, PositionCard> = {}
        for (const row of cardRows) {
          const card = cardFromRow(row)
          if (card !== null) cards[card.id] = card
        }
        const lines: Record<string, RemoteLine> = {}
        for (const row of lineRows) {
          const line = lineFromRow(row)
          if (line !== null) lines[row.line_key] = line
        }
        const summaries: SessionSummary[] = []
        for (const row of sessions) {
          const summary = summaryFromRow(row)
          if (summary !== null && summary.id === row.id) summaries.push(summary)
        }
        return authOk({
          sessionIds: new Set(sessions.map((row) => row.id)),
          sessions: summaries,
          settingsStamps: settingsStampsFromRow(settingsRows[0] ?? null),
          progressResetAt: progressResetFromRow(settingsRows[0] ?? null),
          cards,
          lines,
          settings: settingsFromRow(settingsRows[0] ?? null),
          chess: chessFromRows(chessRows),
        })
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    upload: async (userId, plan) => {
      try {
        // Immutable summaries: insert-if-absent.
        for (const batch of chunks(plan.sessions, BATCH)) {
          check(await client.from('training_sessions').upsert(batch.map((summary) => ({ user_id: userId, ...sessionRow(summary) })), { onConflict: 'user_id,id', ignoreDuplicates: true }))
        }
        for (const batch of chunks(plan.cards, BATCH)) check(await client.rpc('merge_position_cards', { cards: batch.map(cardRow) }))
        for (const batch of chunks(plan.lines, BATCH)) check(await client.rpc('merge_line_progress', { lines: batch.map(({ key, line }) => lineRow(key, line)) }))
        if (plan.settings !== null) check(await client.rpc('fill_user_settings', { additions: plan.settings, stamp: Date.now() }))
        if (plan.chess.length > 0) {
          check(await client.from('chess_accounts').upsert(plan.chess.map((entry) => ({ user_id: userId, ...entry })), { onConflict: 'user_id,provider', ignoreDuplicates: true }))
        }
        return authOk(null)
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    fetchGameIndex: async (userId) => {
      try {
        const [games, reviews, variations] = await Promise.all([
          selectAll<{ game_key: string; saved_at: unknown }>('saved_games', 'game_key, saved_at:metadata->savedAt', userId),
          selectAll<{ cache_key: string; saved_at: string }>('game_reviews', 'cache_key, saved_at', userId),
          selectAll<{ game_key: string; client_updated_at: string }>('game_variations', 'game_key, client_updated_at', userId),
        ])
        const index = <T>(rows: T[], key: (row: T) => string, at: (row: T) => unknown): Record<string, number> => {
          const out: Record<string, number> = {}
          for (const row of rows) out[key(row)] = timeOf(at(row)) ?? 0
          return out
        }
        return authOk({
          games: index(games, (row) => row.game_key, (row) => row.saved_at),
          reviews: index(reviews, (row) => row.cache_key, (row) => row.saved_at),
          variations: index(variations, (row) => row.game_key, (row) => row.client_updated_at),
        })
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    fetchGameRecords: async (userId, keys) => {
      try {
        const games: SavedGame[] = []
        const reviews: StoredReview[] = []
        const variations: StoredVariations[] = []
        for (const batch of chunks(keys.games, 50)) {
          const rows = check(await client.from('saved_games').select('game_key, pgn, metadata').eq('user_id', userId).in('game_key', batch)) as unknown[] | null
          for (const row of rows ?? []) {
            const saved = savedGameFromRow(row as Parameters<typeof savedGameFromRow>[0])
            if (saved !== null) games.push(saved)
          }
        }
        // Reviews can be large: a few per request.
        for (const batch of chunks(keys.reviews, 5)) {
          const rows = check(await client.from('game_reviews').select('cache_key, game_key, result, saved_at').eq('user_id', userId).in('cache_key', batch)) as unknown[] | null
          for (const row of rows ?? []) {
            const stored = reviewFromRow(row as Parameters<typeof reviewFromRow>[0])
            if (stored !== null) reviews.push(stored)
          }
        }
        for (const batch of chunks(keys.variations, 50)) {
          const rows = check(await client.from('game_variations').select('game_key, content_hash, pgn, client_updated_at').eq('user_id', userId).in('game_key', batch)) as unknown[] | null
          for (const row of rows ?? []) {
            const value = variationFromRow(row as Parameters<typeof variationFromRow>[0])
            if (value !== null) variations.push(value)
          }
        }
        return authOk({ games, reviews, variations })
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    pushGameRecords: async (userId, records) => {
      try {
        for (const batch of chunks(records.games, 20)) {
          check(await client.from('saved_games').upsert(batch.map((saved) => ({ user_id: userId, ...savedGameRow(saved) })), { onConflict: 'user_id,game_key', ignoreDuplicates: true }))
        }
        for (const batch of chunks(records.reviews, 3)) check(await client.rpc('put_game_reviews', { rows: batch.map(reviewRow) }))
        for (const batch of chunks(records.variations, 20)) check(await client.rpc('merge_game_variations', { rows: batch.map(variationRow) }))
        return authOk(null)
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    resetProgress: async (userId, at) => {
      try {
        // RLS limits every statement to the caller's rows; the filter is required by PostgREST too.
        for (const table of ['training_sessions', 'position_cards', 'line_progress']) check(await client.from(table).delete().eq('user_id', userId))
        check(await client.rpc('merge_user_settings', { changes: { [PROGRESS_RESET_FIELD]: at }, stamps: { [PROGRESS_RESET_FIELD]: at } }))
        return authOk(null)
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    fetchPuzzleResults: async (userId) => {
      try {
        // PostgREST answers PGRST205 when the table does not exist (migration not applied yet).
        const probe = await client.from('puzzle_results').select('puzzle_id').eq('user_id', userId).limit(1)
        if (probe.error !== null && (probe.error as { code?: unknown }).code === 'PGRST205') return authOk(null)
        const rows = await selectAll<{ puzzle_id: string; first_result: unknown; first_at: unknown; solved_at: unknown }>('puzzle_results', 'puzzle_id, first_result, first_at, solved_at', userId)
        const records: Record<string, PuzzleRecord> = {}
        for (const row of rows) {
          const record = puzzleFromRow(row)
          if (record !== null) records[row.puzzle_id] = record
        }
        return authOk(records)
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    pushPuzzleResults: async (_userId, rows) => {
      try {
        for (const batch of chunks(rows, BATCH)) check(await client.rpc('merge_puzzle_results', { rows: batch.map(([id, record]) => puzzleRow(id, record)) }))
        return authOk(null)
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    pushUsage: async (_userId, rows) => {
      try {
        check(await client.rpc('merge_daily_activity', { rows }))
        return authOk(null)
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
    pushSettings: async (_userId, values, stamps) => {
      try {
        check(await client.rpc('merge_user_settings', { changes: values, stamps }))
        return authOk(null)
      } catch (error) {
        return authFail(error instanceof DataError ? error.code : dataError(error))
      }
    },
  }
}

export function supabaseAdmin(client: SupabaseClient): AdminPort {
  const call = async <T>(name: string, args: Record<string, unknown>, parse: (data: unknown) => T): Promise<AuthResult<T>> => {
    try {
      return authOk(parse(check(await client.rpc(name, args))))
    } catch (error) {
      return authFail(error instanceof DataError ? error.code : dataError(error))
    }
  }
  const rows = (data: unknown): Record<string, unknown>[] => (Array.isArray(data) ? (data as Record<string, unknown>[]) : [])
  return {
    isAdmin: async () => {
      const result = await call('is_admin', {}, (data) => data === true)
      return result.ok && result.value
    },
    overview: (tz) => call('admin_overview', { tz }, overviewFromJson),
    daily: (days, tz) => call('admin_daily', { days, tz }, (data) => rows(data).map(dayFromRow)),
    users: ({ search, sort, pageSize, offset }, tz) =>
      call('admin_users', { search, sort, page_size: pageSize, page_offset: offset, tz }, (data) => userPageFromRows(rows(data))),
  }
}

export function supabasePorts(client: SupabaseClient): CloudPorts {
  return { auth: supabaseAuth(client), profile: supabaseProfile(client), data: supabaseData(client), admin: supabaseAdmin(client) }
}
