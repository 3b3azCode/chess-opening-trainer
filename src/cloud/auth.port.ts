import type { MigrationPlan, RemoteData, SyncedSettings } from './migration'
import type { GameIndex, GameKeys } from './games-sync'
import type { UsageRow } from './usage'
import type { AdminPort } from './admin'
import type { ReviewRecords } from '@/review/review.storage'
import type { PuzzleRecord, PuzzleRecords } from '@/puzzles/puzzle.progress'

/**
 * What the app needs from an auth + profile backend. The Supabase adapter implements it
 * (supabase.adapters.ts); tests use an in-memory fake. UI and stores depend on this only.
 */
export interface AuthUser {
  readonly id: string
  readonly email: string
  readonly emailConfirmed: boolean
}

export type AuthEventKind = 'signed-in' | 'signed-out' | 'password-recovery' | 'user-updated'

export type AuthErrorCode =
  | 'invalid-credentials'
  | 'email-not-confirmed'
  | 'weak-password'
  | 'same-password'
  | 'reauthentication-needed'
  | 'rate-limited'
  | 'invalid-email'
  | 'signup-disabled'
  | 'link-expired'
  | 'session-missing'
  | 'network'
  | 'unknown'

export type AuthResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: AuthErrorCode }

export const authOk = <T>(value: T): AuthResult<T> => ({ ok: true, value })
export const authFail = <T = never>(error: AuthErrorCode): AuthResult<T> => ({ ok: false, error })

export interface SignUpInput {
  readonly email: string
  readonly password: string
  readonly displayName: string | null
  /** Where the verification link returns (this site's /auth/callback). */
  readonly redirectTo: string
}

export interface AuthPort {
  /** Current user from the persisted session (after any code in the URL was exchanged). */
  readonly getUser: () => Promise<AuthUser | null>
  readonly onChange: (listener: (event: AuthEventKind, user: AuthUser | null) => void) => () => void
  /**
   * Sign-up never says whether the email already had an account (no account enumeration): an
   * existing address gets the same "check your email" answer.
   */
  readonly signUp: (input: SignUpInput) => Promise<AuthResult<{ readonly needsConfirmation: boolean }>>
  readonly signIn: (email: string, password: string) => Promise<AuthResult<AuthUser>>
  /** Ends the session on this device only. */
  readonly signOut: () => Promise<AuthResult<null>>
  readonly resendConfirmation: (email: string, redirectTo: string) => Promise<AuthResult<null>>
  /** Same answer whether or not the address has an account. */
  readonly sendPasswordReset: (email: string, redirectTo: string) => Promise<AuthResult<null>>
  readonly updatePassword: (password: string) => Promise<AuthResult<null>>
}

export type ChessProvider = 'chesscom' | 'lichess'

export interface Profile {
  readonly displayName: string | null
}

export type ChessAccounts = Readonly<Partial<Record<ChessProvider, string>>>

export interface ProfilePort {
  readonly getProfile: (userId: string) => Promise<AuthResult<Profile>>
  readonly updateDisplayName: (userId: string, displayName: string | null) => Promise<AuthResult<Profile>>
  readonly getChessAccounts: (userId: string) => Promise<AuthResult<ChessAccounts>>
  readonly setChessAccount: (userId: string, provider: ChessProvider, username: string | null) => Promise<AuthResult<ChessAccounts>>
}

/** Account data reads and merge-safe writes (the database enforces the merge rules). */
export interface DataPort {
  /** Everything the import compares against: session ids, cards, lines, settings, usernames. */
  readonly fetchRemote: (userId: string) => Promise<AuthResult<RemoteData>>
  /** Uploads a plan in bounded batches; safe to repeat (idempotent, never moves data backwards). */
  readonly upload: (userId: string, plan: MigrationPlan) => Promise<AuthResult<null>>
  /** Writes setting fields whose stamp is newer than the account's (newest change per field wins). */
  readonly pushSettings: (userId: string, values: SyncedSettings, stamps: Readonly<Record<string, number>>) => Promise<AuthResult<null>>
  /**
   * Deletes the account's training progress (sessions, cards, lines) and then records the reset
   * time, so other devices drop their older copies. Games, usernames and settings are kept.
   */
  readonly resetProgress: (userId: string, at: number) => Promise<AuthResult<null>>
  /** Keys and times of the account's reviewed games, reviews and variations (no payloads). */
  readonly fetchGameIndex: (userId: string) => Promise<AuthResult<GameIndex>>
  readonly fetchGameRecords: (userId: string, keys: GameKeys) => Promise<AuthResult<ReviewRecords>>
  /** Games insert-if-absent, reviews newer-wins per analysis identity, variations newest edit. */
  readonly pushGameRecords: (userId: string, records: ReviewRecords) => Promise<AuthResult<null>>
  /** Running usage totals of this device; the larger value wins, so repeating is harmless. */
  readonly pushUsage: (userId: string, rows: readonly UsageRow[]) => Promise<AuthResult<null>>
  /**
   * Every puzzle result of the account (puzzle_results). null when the server does not have the
   * table yet (migration not applied): puzzles are then skipped instead of failing every round.
   */
  readonly fetchPuzzleResults: (userId: string) => Promise<AuthResult<PuzzleRecords | null>>
  /** Merges results: the earlier first attempt and the earliest clean solve win (puzzles-sync.ts). */
  readonly pushPuzzleResults: (userId: string, rows: readonly (readonly [string, PuzzleRecord])[]) => Promise<AuthResult<null>>
}

export interface CloudPorts {
  readonly auth: AuthPort
  readonly profile: ProfilePort
  readonly data: DataPort
  readonly admin: AdminPort
}

// ------------------------------------------------------------------------------------------------
// Validation shared by the forms and the adapters (the database has the same checks).
// ------------------------------------------------------------------------------------------------
export const PASSWORD_MIN = 8
export const DISPLAY_NAME_MAX = 40
export const CHESS_USERNAME = /^[A-Za-z0-9_-]{2,50}$/

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}

export function normalizeDisplayName(value: string): string | null {
  const trimmed = value.trim().replace(/\s+/g, ' ')
  return trimmed === '' ? null : trimmed.slice(0, DISPLAY_NAME_MAX)
}

/** Only same-site paths may be used as a post-login destination (no open redirects). */
export function safeNextPath(value: string | null): string {
  if (value === null || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/'
  if (/^\/(login|signup|forgot-password|reset-password|auth\/)/.test(value)) return '/'
  return value
}
