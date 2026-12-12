/**
 * Admin reports (supabase/migrations/20261212150000_admin_usage.sql). The database decides who may
 * read them; `isAdmin` here only decides whether the app shows the link and the page.
 */
import type { AuthResult } from './auth.port'
import { USAGE_KINDS } from './usage'
import type { UsageCounts, UsageKind } from './usage'

export interface AdminOverview {
  readonly users: { readonly total: number; readonly confirmed: number; readonly newToday: number; readonly new7: number; readonly new30: number }
  readonly active: { readonly today: number; readonly last7: number; readonly last30: number; readonly visitorsToday: number }
  readonly totals: UsageCounts
}

export interface AdminDay extends UsageCounts {
  /** YYYY-MM-DD */
  readonly day: string
  readonly signups: number
  readonly visitors: number
  readonly active: number
}

export interface AdminUser extends UsageCounts {
  readonly id: string
  readonly email: string
  readonly displayName: string | null
  readonly confirmed: boolean
  readonly createdAt: number
  readonly lastDay: string | null
  readonly activeDays: number
}

export type AdminSort = 'recent' | 'newest' | 'email'

export interface AdminUserQuery {
  readonly search: string
  readonly sort: AdminSort
  readonly pageSize: number
  readonly offset: number
}

export interface AdminUserPage {
  readonly users: readonly AdminUser[]
  /** All accounts that match the search, not only this page. */
  readonly matches: number
}

export interface AdminPort {
  /** False also when the database has no admin reports yet or cannot be reached. */
  readonly isAdmin: () => Promise<boolean>
  readonly overview: (tz: string) => Promise<AuthResult<AdminOverview>>
  readonly daily: (days: number, tz: string) => Promise<AuthResult<readonly AdminDay[]>>
  readonly users: (query: AdminUserQuery, tz: string) => Promise<AuthResult<AdminUserPage>>
}

type Row = Readonly<Record<string, unknown>>
const record = (value: unknown): Row => (typeof value === 'object' && value !== null ? (value as Row) : {})
const count = (value: unknown): number => {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number : 0
}
const usage = (row: Row): UsageCounts => Object.fromEntries(USAGE_KINDS.map((kind) => [kind, count(row[kind])])) as Record<UsageKind, number>
const text = (value: unknown): string | null => (typeof value === 'string' ? value : null)

export function overviewFromJson(value: unknown): AdminOverview {
  const { users, active, totals } = record(value)
  const u = record(users)
  const a = record(active)
  return {
    users: { total: count(u.total), confirmed: count(u.confirmed), newToday: count(u.newToday), new7: count(u.new7), new30: count(u.new30) },
    active: { today: count(a.today), last7: count(a.last7), last30: count(a.last30), visitorsToday: count(a.visitorsToday) },
    totals: usage(record(totals)),
  }
}

export const dayFromRow = (row: Row): AdminDay => ({
  day: text(row.day) ?? '',
  signups: count(row.signups),
  visitors: count(row.visitors),
  active: count(row.active),
  ...usage(row),
})

export function userPageFromRows(rows: readonly Row[]): AdminUserPage {
  return {
    matches: count(rows[0]?.matches),
    users: rows.map((row) => ({
      id: text(row.id) ?? '',
      email: text(row.email) ?? '',
      displayName: text(row.display_name),
      confirmed: row.confirmed === true,
      createdAt: Date.parse(text(row.created_at) ?? ''),
      lastDay: text(row.last_day),
      activeDays: count(row.active_days),
      ...usage(row),
    })),
  }
}
