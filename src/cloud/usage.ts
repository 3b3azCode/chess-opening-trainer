/**
 * Daily usage of one account on one device: how often it visited the app and did each kind of real
 * action, per LOCAL calendar day. Numbers only, no contents. Pure; stored and uploaded by
 * stores/usage.ts, read by the admin dashboard (supabase/migrations/20261212150000_admin_usage.sql).
 */
import { dayKey } from '@/progress/activity'

export const USAGE_KINDS = ['visits', 'openings', 'trainings', 'games', 'analyses'] as const
export type UsageKind = (typeof USAGE_KINDS)[number]
export type UsageCounts = Readonly<Record<UsageKind, number>>

export interface UsageRow extends UsageCounts {
  /** YYYY-MM-DD */
  readonly day: string
  readonly device: string
}

export interface UsageLog {
  readonly version: 1
  /** Random name of this browser for this account; the server adds devices up. */
  readonly device: string
  /** Running totals per day. */
  readonly days: Readonly<Record<string, UsageCounts>>
  /** The totals the server has confirmed. */
  readonly sent: Readonly<Record<string, UsageCounts>>
  readonly lastVisitAt: number
}

/** Coming back after this long is a new visit; reloading the page is not. */
export const VISIT_GAP_MS = 30 * 60_000
/** Confirmed days older than this are dropped here; the server refuses days older than 60. */
const KEEP_DAYS = 7
const MAX_DAYS = 60
const ZERO: UsageCounts = { visits: 0, openings: 0, trainings: 0, games: 0, analyses: 0 }

export const newUsageLog = (device: string): UsageLog => ({ version: 1, device, days: {}, sent: {}, lastVisitAt: 0 })

export function addUsage(log: UsageLog, kind: UsageKind, now: number): UsageLog {
  const day = dayKey(now)
  const counts = log.days[day] ?? ZERO
  return { ...log, days: { ...log.days, [day]: { ...counts, [kind]: counts[kind] + 1 } } }
}

/** Counts a visit, unless the last one was moments ago on the same day. */
export function addVisit(log: UsageLog, now: number): UsageLog {
  const recent = now >= log.lastVisitAt && now - log.lastVisitAt < VISIT_GAP_MS && dayKey(now) === dayKey(log.lastVisitAt)
  return recent ? log : { ...addUsage(log, 'visits', now), lastVisitAt: now }
}

export function unsentRows(log: UsageLog): UsageRow[] {
  return Object.entries(log.days)
    .filter(([day, counts]) => USAGE_KINDS.some((kind) => counts[kind] > (log.sent[day]?.[kind] ?? 0)))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-MAX_DAYS)
    .map(([day, counts]) => ({ day, device: log.device, ...counts }))
}

/** Marks uploaded totals as confirmed and forgets old days. Actions counted meanwhile stay unsent. */
export function confirmRows(log: UsageLog, rows: readonly UsageRow[], now: number): UsageLog {
  const sent: Record<string, UsageCounts> = { ...log.sent }
  for (const row of rows) sent[row.day] = { visits: row.visits, openings: row.openings, trainings: row.trainings, games: row.games, analyses: row.analyses }
  const oldest = dayKey(now - KEEP_DAYS * 86_400_000)
  const days = Object.fromEntries(Object.entries(log.days).filter(([day]) => day >= oldest || sent[day] === undefined))
  return { ...log, days, sent: Object.fromEntries(Object.entries(sent).filter(([day]) => days[day] !== undefined)) }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

function parseDays(value: unknown): Record<string, UsageCounts> {
  const out: Record<string, UsageCounts> = {}
  if (!isRecord(value)) return out
  for (const [day, counts] of Object.entries(value)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isRecord(counts)) continue
    const clean = { ...ZERO }
    for (const kind of USAGE_KINDS) {
      const count = counts[kind]
      if (typeof count === 'number' && Number.isInteger(count) && count > 0) clean[kind] = count
    }
    out[day] = clean
  }
  return out
}

/** Null when nothing usable is stored. */
export function parseUsage(raw: string | null): UsageLog | null {
  try {
    const value: unknown = JSON.parse(raw ?? 'null')
    if (!isRecord(value) || value.version !== 1 || typeof value.device !== 'string' || !/^[A-Za-z0-9-]{8,40}$/.test(value.device)) return null
    return { version: 1, device: value.device, days: parseDays(value.days), sent: parseDays(value.sent), lastVisitAt: typeof value.lastVisitAt === 'number' ? value.lastVisitAt : 0 }
  } catch {
    return null
  }
}
