/**
 * Activity figures from the stored session summaries: daily totals, streaks and recent recall.
 * Days are LOCAL calendar days. Pure.
 */
import type { SessionSummary } from './progress.types'

export interface DayActivity {
  /** Local date, YYYY-MM-DD. */
  readonly day: string
  readonly sessions: number
  readonly positions: number
  readonly firstTry: number
  readonly durationMs: number
}

export interface ActivityTotals {
  readonly sessions: number
  readonly positions: number
  readonly firstTry: number
  readonly durationMs: number
  /** firstTry / positions, null with no positions. */
  readonly recall: number | null
  readonly currentStreak: number
  readonly longestStreak: number
  readonly activeDays: number
}

const pad = (value: number): string => String(value).padStart(2, '0')

export function dayKey(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Day number of a local date (DST-safe: built from the calendar fields). */
function dayNumber(timestamp: number): number {
  const date = new Date(timestamp)
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

function keyOfNumber(day: number): string {
  const date = new Date(day * 86_400_000)
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

/** The last `days` local days ending today, oldest first, including empty days. */
export function dailyActivity(sessions: readonly SessionSummary[], days: number, now: number): DayActivity[] {
  const buckets = new Map<string, { sessions: number; positions: number; firstTry: number; durationMs: number }>()
  for (const session of sessions) {
    const key = dayKey(session.endedAt)
    const bucket = buckets.get(key) ?? { sessions: 0, positions: 0, firstTry: 0, durationMs: 0 }
    bucket.sessions += 1
    bucket.positions += session.positions
    bucket.firstTry += session.firstTry
    bucket.durationMs += session.durationMs
    buckets.set(key, bucket)
  }
  const today = dayNumber(now)
  const result: DayActivity[] = []
  for (let day = today - days + 1; day <= today; day += 1) {
    const key = keyOfNumber(day)
    result.push({ day: key, ...(buckets.get(key) ?? { sessions: 0, positions: 0, firstTry: 0, durationMs: 0 }) })
  }
  return result
}

/** Current streak counts consecutive active days ending today, or yesterday if today is empty. */
export function streaks(timestamps: readonly number[], now: number): { current: number; longest: number; activeDays: number } {
  const days = [...new Set(timestamps.map(dayNumber))].sort((a, b) => a - b)
  const set = new Set(days)
  let longest = 0
  let run = 0
  let previous: number | null = null
  for (const day of days) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = day
  }
  let day = dayNumber(now)
  if (!set.has(day)) day -= 1
  let current = 0
  while (set.has(day)) {
    current += 1
    day -= 1
  }
  return { current, longest, activeDays: days.length }
}

/** `activeTimes`: other actions that count for the streak (activity-log.ts). */
export function activityTotals(sessions: readonly SessionSummary[], now: number, activeTimes: readonly number[] = []): ActivityTotals {
  let positions = 0
  let firstTry = 0
  let durationMs = 0
  for (const session of sessions) {
    positions += session.positions
    firstTry += session.firstTry
    durationMs += session.durationMs
  }
  const streak = streaks(
    [...sessions.map((session) => session.endedAt), ...activeTimes],
    now,
  )
  return {
    sessions: sessions.length,
    positions,
    firstTry,
    durationMs,
    recall: positions === 0 ? null : firstTry / positions,
    currentStreak: streak.current,
    longestStreak: streak.longest,
    activeDays: streak.activeDays,
  }
}

/** Per-session recall (first-try / positions) of the last `count` sessions with positions, oldest first. */
export function recallTrend(sessions: readonly SessionSummary[], count: number): { id: string; endedAt: number; recall: number }[] {
  return sessions
    .filter((session) => session.positions > 0)
    .slice(-count)
    .map((session) => ({ id: session.id, endedAt: session.endedAt, recall: session.firstTry / session.positions }))
}
