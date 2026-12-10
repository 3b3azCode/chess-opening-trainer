/**
 * Supabase implementations of the auth and profile ports. Errors are mapped to AuthErrorCode by
 * their documented `code`; nothing from the server is shown to the user verbatim.
 */
import type { SupabaseClient, User } from '@supabase/supabase-js'
import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js'
import type { AuthErrorCode, AuthEventKind, AuthPort, AuthResult, AuthUser, ChessAccounts, ChessProvider, CloudPorts, ProfilePort } from './auth.port'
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

export function supabasePorts(client: SupabaseClient): CloudPorts {
  return { auth: supabaseAuth(client), profile: supabaseProfile(client) }
}
