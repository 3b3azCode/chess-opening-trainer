/**
 * Account state (Phase 7.5.2). `disabled` = this installation has no cloud configuration (guest
 * only, no account UI). `guest` = cloud available, nobody signed in. The persisted session itself
 * is owned by the Supabase client (localStorage "cot.auth"); this store only mirrors it.
 */
import { create } from 'zustand'
import { setStorageScope } from '@/storage/storage-scope'
import type { AdminPort } from '@/cloud/admin'
import type { AuthErrorCode, AuthResult, AuthUser, ChessAccounts, ChessProvider, CloudPorts, DataPort, Profile } from '@/cloud/auth.port'
import { authFail, authOk, normalizeDisplayName } from '@/cloud/auth.port'
import { cloudConfig } from '@/cloud/cloud.config'
import { loadCloudPorts } from '@/cloud/cloud.runtime'

export type AuthStatus = 'disabled' | 'loading' | 'guest' | 'signed-in'

export interface AuthState {
  readonly status: AuthStatus
  readonly user: AuthUser | null
  readonly profile: Profile | null
  readonly chessAccounts: ChessAccounts
  /** The session came from a password recovery link: the reset form may set a new password. */
  readonly recovery: boolean
  /** May open /admin; null until the server has answered. The database checks every report itself. */
  readonly admin: boolean | null
}

export interface AuthActions {
  /** Resolves the ports and the current session; idempotent. */
  readonly start: () => Promise<void>
  readonly signIn: (email: string, password: string) => Promise<AuthResult<AuthUser>>
  readonly signUp: (email: string, password: string, displayName: string) => Promise<AuthResult<{ readonly needsConfirmation: boolean }>>
  readonly resendConfirmation: (email: string) => Promise<AuthResult<null>>
  readonly sendPasswordReset: (email: string) => Promise<AuthResult<null>>
  readonly updatePassword: (password: string) => Promise<AuthResult<null>>
  readonly signOut: () => Promise<AuthResult<null>>
  readonly saveDisplayName: (value: string) => Promise<AuthResult<Profile>>
  readonly saveChessAccount: (provider: ChessProvider, username: string) => Promise<AuthResult<ChessAccounts>>
}

export type AuthStore = AuthState & AuthActions

/** Links in auth emails return to this site. */
export const authRedirect = (path: '/auth/callback' | '/reset-password'): string => `${window.location.origin}${path}`

const initial = (): AuthState => ({
  status: cloudConfig.ok ? 'loading' : 'disabled',
  user: null,
  profile: null,
  chessAccounts: {},
  recovery: false,
  admin: null,
})

let ports: CloudPorts | null = null
let started: Promise<void> | null = null
let unsubscribe: (() => void) | null = null

const unavailable = <T>(): AuthResult<T> => authFail<T>('unknown')

export const useAuthStore = create<AuthStore>()((set, get) => {
  /** Profile and usernames are best effort: a failure keeps the account usable. */
  const loadProfile = async (user: AuthUser): Promise<void> => {
    if (ports === null) return
    const [profile, accounts] = await Promise.all([ports.profile.getProfile(user.id), ports.profile.getChessAccounts(user.id)])
    if (get().user?.id !== user.id) return
    set({ profile: profile.ok ? profile.value : get().profile, chessAccounts: accounts.ok ? accounts.value : get().chessAccounts })
  }

  const loadAdmin = async (user: AuthUser): Promise<void> => {
    const admin = (await ports?.admin.isAdmin()) ?? false
    if (get().user?.id === user.id) set({ admin })
  }

  const applyUser = (user: AuthUser | null): void => {
    const previous = get().user
    // Local data partition follows the account (session isolation, Phase 7.5.4).
    setStorageScope(user?.id ?? null)
    if (user === null) {
      set({ status: 'guest', user: null, profile: null, chessAccounts: {}, recovery: false, admin: null })
      return
    }
    // A different account never inherits the previous one's profile.
    set(previous?.id === user.id ? { status: 'signed-in', user } : { status: 'signed-in', user, profile: null, chessAccounts: {}, admin: null })
    if (previous?.id !== user.id) {
      void loadProfile(user)
      void loadAdmin(user)
    }
  }

  return {
    ...initial(),
    start: () => {
      if (started !== null) return started
      started = (async () => {
        ports = await loadCloudPorts()
        if (ports === null) {
          set({ status: 'disabled' })
          return
        }
        unsubscribe?.()
        unsubscribe = ports.auth.onChange((event, user) => {
          if (event === 'password-recovery') set({ recovery: true })
          if (event === 'signed-out') applyUser(null)
          else applyUser(user)
        })
        applyUser(await ports.auth.getUser())
      })()
      return started
    },
    signIn: async (email, password) => {
      if (ports === null) return unavailable()
      const result = await ports.auth.signIn(email, password)
      if (result.ok) applyUser(result.value)
      return result
    },
    signUp: async (email, password, displayName) => {
      if (ports === null) return unavailable()
      return ports.auth.signUp({ email, password, displayName: normalizeDisplayName(displayName), redirectTo: authRedirect('/auth/callback') })
    },
    resendConfirmation: async (email) => (ports === null ? unavailable() : ports.auth.resendConfirmation(email, authRedirect('/auth/callback'))),
    sendPasswordReset: async (email) => (ports === null ? unavailable() : ports.auth.sendPasswordReset(email, authRedirect('/reset-password'))),
    updatePassword: async (password) => {
      if (ports === null) return unavailable()
      const result = await ports.auth.updatePassword(password)
      if (result.ok) set({ recovery: false })
      return result
    },
    signOut: async () => {
      if (ports === null) return unavailable()
      const result = await ports.auth.signOut()
      // Locally signed out even if the server call failed (the token is dropped either way).
      applyUser(null)
      return result.ok ? result : authOk(null)
    },
    saveDisplayName: async (value) => {
      const user = get().user
      if (ports === null || user === null) return unavailable()
      const result = await ports.profile.updateDisplayName(user.id, normalizeDisplayName(value))
      if (result.ok) set({ profile: result.value })
      return result
    },
    saveChessAccount: async (provider, username) => {
      const user = get().user
      if (ports === null || user === null) return unavailable()
      const trimmed = username.trim()
      const result = await ports.profile.setChessAccount(user.id, provider, trimmed === '' ? null : trimmed)
      if (result.ok) set({ chessAccounts: result.value })
      return result
    },
  }
})

/** Data port of the started cloud session (null in guest-only installations or before start). */
export function cloudData(): DataPort | null {
  return ports?.data ?? null
}

export function adminData(): AdminPort | null {
  return ports?.admin ?? null
}

/** TEST ONLY: forget the started session so the next start() resolves the (test) ports again. */
export function resetAuthForTests(): void {
  unsubscribe?.()
  unsubscribe = null
  started = null
  ports = null
  setStorageScope(null)
  useAuthStore.setState({ ...initial(), status: 'loading' })
}

export type { AuthErrorCode }
