/**
 * Daily activity log: how often each kind of real action happened on each LOCAL calendar day.
 * Opening the site alone is not an action. Drives the day streak (together with finished sessions,
 * which are older than this log). Pure and immutable.
 */
import { dayKey, streaks } from './activity'
import type { SessionSummary } from './progress.types'

/** opening = an opening was viewed, train = Learn / Practice, play = a game against the computer, analysis = a game review or free analysis. */
export const ACTIVITY_KINDS = ['opening', 'train', 'play', 'analysis'] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

export type DayCounts = Readonly<Partial<Record<ActivityKind, number>>>

export interface ActivityLog {
  readonly version: 1
  /** Keyed by local date, YYYY-MM-DD. */
  readonly days: Readonly<Record<string, DayCounts>>
}

export const EMPTY_ACTIVITY: ActivityLog = { version: 1, days: {} }
/** Bound of the stored log (a bit over two years). */
export const MAX_ACTIVITY_DAYS = 800

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

export function addActivity(log: ActivityLog, kind: ActivityKind, now: number): ActivityLog {
  const day = dayKey(now)
  const counts = log.days[day] ?? {}
  const days: Record<string, DayCounts> = { ...log.days, [day]: { ...counts, [kind]: (counts[kind] ?? 0) + 1 } }
  const extra = Object.keys(days).sort().slice(0, -MAX_ACTIVITY_DAYS)
  for (const key of extra) delete days[key]
  return { version: 1, days }
}

/** Reads a stored log; damaged days and counts are dropped, anything else unreadable gives an empty log. */
export function parseActivity(raw: string | null): ActivityLog {
  if (raw === null) return EMPTY_ACTIVITY
  try {
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value) || value.version !== 1 || !isRecord(value.days)) return EMPTY_ACTIVITY
    const days: Record<string, DayCounts> = {}
    for (const [day, counts] of Object.entries(value.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isRecord(counts)) continue
      const clean: Partial<Record<ActivityKind, number>> = {}
      for (const kind of ACTIVITY_KINDS) {
        const count = counts[kind]
        if (typeof count === 'number' && Number.isInteger(count) && count > 0) clean[kind] = count
      }
      if (Object.keys(clean).length > 0) days[day] = clean
    }
    return { version: 1, days }
  } catch {
    return EMPTY_ACTIVITY
  }
}

/** Local noon of each logged day, to combine with session times. */
export function activityTimes(log: ActivityLog): number[] {
  return Object.keys(log.days).map((day) => new Date(`${day}T12:00:00`).getTime())
}

export interface DayStreak {
  readonly current: number
  readonly longest: number
  readonly activeToday: boolean
}

/** The one streak shown everywhere: days with an action or a finished session. */
export function dayStreak(log: ActivityLog, sessions: readonly SessionSummary[], now: number): DayStreak {
  const times = [...activityTimes(log), ...sessions.map((session) => session.endedAt)]
  const { current, longest } = streaks(times, now)
  const today = dayKey(now)
  return { current, longest, activeToday: times.some((time) => dayKey(time) === today) }
}
