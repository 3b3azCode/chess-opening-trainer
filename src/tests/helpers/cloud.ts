/**
 * TEST ONLY: in-memory auth + profile backend with the behavior the app relies on from Supabase:
 * email confirmation before sign-in, no account enumeration, per-user profile rows, recovery links.
 */
import type { AuthErrorCode, AuthEventKind, AuthUser, ChessAccounts, ChessProvider, CloudPorts, Profile } from '@/cloud/auth.port'
import { authFail, authOk } from '@/cloud/auth.port'
import type { RemoteLine, SyncedSettings } from '@/cloud/migration'
import { mergeCard, mergeLine } from '@/cloud/migration'
import type { UsageRow } from '@/cloud/usage'
import type { AdminDay, AdminOverview, AdminUser, AdminUserQuery } from '@/cloud/admin'
import type { PositionCard, SessionSummary } from '@/progress/progress.types'
import type { SavedGame, StoredReview, StoredVariations } from '@/review/review.storage'
import type { PuzzleRecord } from '@/puzzles/puzzle.progress'
import { mergeRecord } from '@/cloud/puzzles-sync'

interface FakeAccount {
  id: string
  email: string
  password: string
  confirmed: boolean
  profile: Profile
  chess: Partial<Record<ChessProvider, string>>
  data: { sessions: Map<string, SessionSummary>; cards: Map<string, PositionCard>; lines: Map<string, RemoteLine>; settings: SyncedSettings; settingsStamps: Record<string, number>; progressResetAt?: number
    games: Map<string, SavedGame>; reviews: Map<string, StoredReview>; variations: Map<string, StoredVariations>; puzzles: Map<string, PuzzleRecord> }
}

export interface SentEmail {
  readonly kind: 'confirm' | 'reset'
  readonly to: string
  readonly redirectTo: string
}

export class FakeCloud {
  readonly accounts = new Map<string, FakeAccount>()
  readonly emails: SentEmail[] = []
  current: AuthUser | null = null
  /** Next call of these operations fails with the code (once). */
  failNext: Partial<Record<'signIn' | 'signUp' | 'reset' | 'update' | 'profile' | 'fetch' | 'upload' | 'usage' | 'admin', AuthErrorCode>> = {}
  /** Uploads seen by the data port (to prove what was or was not sent). */
  uploads = 0
  /** Like a server where the puzzle_results migration was not applied yet. */
  noPuzzleTable = false
  /** Admin reports and the emails that may read them. */
  readonly admins = new Set<string>()
  reports: { overview: AdminOverview; days: readonly AdminDay[]; users: readonly AdminUser[] } | null = null
  readonly userQueries: AdminUserQuery[] = []
  /** Usage totals received, by day and device. */
  readonly usage = new Map<string, UsageRow>()
  private listeners = new Set<(event: AuthEventKind, user: AuthUser | null) => void>()
  private seq = 0

  addAccount(email: string, password: string, options: { confirmed?: boolean; displayName?: string } = {}): string {
    this.seq += 1
    const id = `user-${this.seq}`
    this.accounts.set(email.toLowerCase(), { id, email, password, confirmed: options.confirmed ?? true, profile: { displayName: options.displayName ?? null }, chess: {}, data: { sessions: new Map(), cards: new Map(), lines: new Map(), settings: {}, settingsStamps: {}, games: new Map(), reviews: new Map(), variations: new Map(), puzzles: new Map() } })
    return id
  }

  /** Account data of a user (tests read and seed it directly). */
  dataOf(email: string): FakeAccount['data'] {
    return this.accounts.get(email.toLowerCase())!.data
  }

  private byId(id: string): FakeAccount | undefined {
    return [...this.accounts.values()].find((account) => account.id === id)
  }

  private userOf(account: FakeAccount): AuthUser {
    return { id: account.id, email: account.email, emailConfirmed: account.confirmed }
  }

  private emit(event: AuthEventKind, user: AuthUser | null): void {
    for (const listener of this.listeners) listener(event, user)
  }

  /** Simulates opening the confirmation link: the address is confirmed and the browser signed in. */
  openConfirmationLink(email: string): void {
    const account = this.accounts.get(email.toLowerCase())
    if (account === undefined) throw new Error('no account')
    account.confirmed = true
    this.current = this.userOf(account)
    this.emit('signed-in', this.current)
  }

  /** Simulates opening the recovery link: a recovery session starts. */
  openRecoveryLink(email: string): void {
    const account = this.accounts.get(email.toLowerCase())
    if (account === undefined) throw new Error('no account')
    this.current = this.userOf(account)
    this.emit('password-recovery', this.current)
    this.emit('signed-in', this.current)
  }

  private takeFailure(op: keyof FakeCloud['failNext']): AuthErrorCode | undefined {
    const code = this.failNext[op]
    delete this.failNext[op]
    return code
  }

  private adminReports(): FakeCloud['reports'] {
    return this.admins.has(this.current?.email ?? '') ? this.reports : null
  }

  ports(): CloudPorts {
    const own = (userId: string): FakeAccount | undefined => (this.current?.id === userId ? this.byId(userId) : undefined)
    return {
      admin: {
        isAdmin: async () => this.adminReports() !== null,
        overview: async () => {
          const failure = this.takeFailure('admin')
          const value = this.adminReports()
          return failure !== undefined || value === null ? authFail(failure ?? 'unknown') : authOk(value.overview)
        },
        daily: async (days) => {
          const value = this.adminReports()
          return value === null ? authFail('unknown') : authOk(value.days.slice(-days))
        },
        users: async (query) => {
          this.userQueries.push(query)
          const value = this.adminReports()
          if (value === null) return authFail('unknown')
          const found = value.users.filter((user) => user.email.includes(query.search))
          return authOk({ matches: found.length, users: found.slice(query.offset, query.offset + query.pageSize) })
        },
      },
      data: {
        fetchRemote: async (userId) => {
          const failure = this.takeFailure('fetch')
          if (failure !== undefined) return authFail(failure)
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          return authOk({
            sessionIds: new Set(account.data.sessions.keys()),
            sessions: [...account.data.sessions.values()],
            settingsStamps: { ...account.data.settingsStamps },
            progressResetAt: account.data.progressResetAt ?? 0,
            cards: Object.fromEntries(account.data.cards),
            lines: Object.fromEntries(account.data.lines),
            settings: { ...account.data.settings },
            chess: { ...account.chess },
          })
        },
        upload: async (userId, plan) => {
          const failure = this.takeFailure('upload')
          if (failure !== undefined) return authFail(failure)
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          this.uploads += 1
          for (const summary of plan.sessions) if (!account.data.sessions.has(summary.id)) account.data.sessions.set(summary.id, summary)
          for (const card of plan.cards) account.data.cards.set(card.id, mergeCard(card, account.data.cards.get(card.id)))
          for (const { key, line } of plan.lines) account.data.lines.set(key, mergeLine(line, account.data.lines.get(key)))
          if (plan.settings !== null) {
            for (const key of Object.keys(plan.settings)) if (!(key in account.data.settings)) account.data.settingsStamps[key] = Date.now()
            account.data.settings = { ...plan.settings, ...account.data.settings }
          }
          for (const { provider, username } of plan.chess) account.chess[provider] ??= username
          return authOk(null)
        },
        fetchGameIndex: async (userId) => {
          const failure = this.takeFailure('fetch')
          if (failure !== undefined) return authFail(failure)
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          const { games, reviews, variations } = account.data
          return authOk({
            games: Object.fromEntries([...games.values()].map((saved) => [saved.gameKey, saved.savedAt])),
            reviews: Object.fromEntries([...reviews.values()].map((stored) => [stored.cacheKey, stored.savedAt])),
            variations: Object.fromEntries([...variations.values()].map((value) => [value.gameKey, value.updatedAt])),
          })
        },
        fetchGameRecords: async (userId, keys) => {
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          const pick = <T>(map: Map<string, T>, wanted: readonly string[]): T[] => wanted.flatMap((key) => (map.has(key) ? [map.get(key)!] : []))
          return authOk({ games: pick(account.data.games, keys.games), reviews: pick(account.data.reviews, keys.reviews), variations: pick(account.data.variations, keys.variations) })
        },
        pushGameRecords: async (userId, records) => {
          const failure = this.takeFailure('upload')
          if (failure !== undefined) return authFail(failure)
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          this.uploads += 1
          for (const saved of records.games) if (!account.data.games.has(saved.gameKey)) account.data.games.set(saved.gameKey, saved)
          for (const stored of records.reviews) if (stored.savedAt > (account.data.reviews.get(stored.cacheKey)?.savedAt ?? -1)) account.data.reviews.set(stored.cacheKey, stored)
          for (const value of records.variations) if (value.updatedAt > (account.data.variations.get(value.gameKey)?.updatedAt ?? -1)) account.data.variations.set(value.gameKey, value)
          return authOk(null)
        },
        resetProgress: async (userId, at) => {
          const failure = this.takeFailure('reset')
          if (failure !== undefined) return authFail(failure)
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          account.data.sessions.clear()
          account.data.cards.clear()
          account.data.lines.clear()
          account.data.progressResetAt = at
          return authOk(null)
        },
        fetchPuzzleResults: async (userId) => {
          if (this.noPuzzleTable) return authOk(null)
          const failure = this.takeFailure('fetch')
          if (failure !== undefined) return authFail(failure)
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          return authOk(Object.fromEntries(account.data.puzzles))
        },
        pushPuzzleResults: async (userId, rows) => {
          const failure = this.takeFailure('upload')
          if (failure !== undefined) return authFail(failure)
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          this.uploads += 1
          for (const [id, record] of rows) account.data.puzzles.set(id, mergeRecord(account.data.puzzles.get(id), record)!)
          return authOk(null)
        },
        pushUsage: async (userId, rows) => {
          const failure = this.takeFailure('usage')
          if (failure !== undefined) return authFail(failure)
          if (own(userId) === undefined) return authFail('session-missing')
          for (const row of rows) this.usage.set(`${userId}|${row.day}|${row.device}`, row)
          return authOk(null)
        },
        pushSettings: async (userId, values, stamps) => {
          const failure = this.takeFailure('upload')
          if (failure !== undefined) return authFail(failure)
          const account = own(userId)
          if (account === undefined) return authFail('session-missing')
          this.uploads += 1
          for (const [key, value] of Object.entries(values)) {
            const stamp = stamps[key] ?? 0
            if (stamp > (account.data.settingsStamps[key] ?? -1)) {
              account.data.settings = { ...account.data.settings, [key]: value }
              account.data.settingsStamps[key] = stamp
            }
          }
          return authOk(null)
        },
      },
      auth: {
        getUser: async () => this.current,
        onChange: (listener) => {
          this.listeners.add(listener)
          return () => this.listeners.delete(listener)
        },
        signUp: async ({ email, password, displayName, redirectTo }) => {
          const failure = this.takeFailure('signUp')
          if (failure !== undefined) return authFail(failure)
          if (!this.accounts.has(email.toLowerCase())) this.addAccount(email, password, { confirmed: false, displayName: displayName ?? undefined })
          // Same answer for an existing address (no enumeration); the email is only sent to new ones.
          else return authOk({ needsConfirmation: true })
          this.emails.push({ kind: 'confirm', to: email, redirectTo })
          return authOk({ needsConfirmation: true })
        },
        signIn: async (email, password) => {
          const failure = this.takeFailure('signIn')
          if (failure !== undefined) return authFail(failure)
          const account = this.accounts.get(email.trim().toLowerCase())
          if (account === undefined || account.password !== password) return authFail('invalid-credentials')
          if (!account.confirmed) return authFail('email-not-confirmed')
          this.current = this.userOf(account)
          this.emit('signed-in', this.current)
          return authOk(this.current)
        },
        signOut: async () => {
          this.current = null
          this.emit('signed-out', null)
          return authOk(null)
        },
        resendConfirmation: async (email, redirectTo) => {
          this.emails.push({ kind: 'confirm', to: email, redirectTo })
          return authOk(null)
        },
        sendPasswordReset: async (email, redirectTo) => {
          const failure = this.takeFailure('reset')
          if (failure !== undefined) return authFail(failure)
          if (this.accounts.has(email.toLowerCase())) this.emails.push({ kind: 'reset', to: email, redirectTo })
          return authOk(null)
        },
        updatePassword: async (password) => {
          const failure = this.takeFailure('update')
          if (failure !== undefined) return authFail(failure)
          const account = this.current === null ? undefined : this.byId(this.current.id)
          if (account === undefined) return authFail('session-missing')
          if (account.password === password) return authFail('same-password')
          account.password = password
          return authOk(null)
        },
      },
      profile: {
        getProfile: async (userId) => {
          const account = this.byId(userId)
          return account === undefined ? authFail('unknown') : authOk(account.profile)
        },
        updateDisplayName: async (userId, displayName) => {
          const failure = this.takeFailure('profile')
          if (failure !== undefined) return authFail(failure)
          // Like RLS: only the signed-in user's own row.
          const account = this.current?.id === userId ? this.byId(userId) : undefined
          if (account === undefined) return authFail('unknown')
          account.profile = { displayName }
          return authOk(account.profile)
        },
        getChessAccounts: async (userId) => {
          const account = this.byId(userId)
          return account === undefined ? authFail('unknown') : authOk({ ...account.chess } as ChessAccounts)
        },
        setChessAccount: async (userId, provider, username) => {
          const account = this.current?.id === userId ? this.byId(userId) : undefined
          if (account === undefined) return authFail('unknown')
          if (username === null) delete account.chess[provider]
          else account.chess[provider] = username
          return authOk({ ...account.chess } as ChessAccounts)
        },
      },
    }
  }
}
