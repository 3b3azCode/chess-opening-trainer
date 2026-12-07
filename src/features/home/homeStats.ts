/**
 * Home page numbers, computed only from the stored session results (cot.training.results keeps
 * the newest 20 sessions, so these are "recent" figures, and the UI says so). Pure and tested.
 */
import type { SessionResult } from '@/training/session-summary.service'

export interface HomeStats {
  readonly sessions: number
  readonly positions: number
  /** Position-weighted recall accuracy (0..1) over sessions that have one; null if none do. */
  readonly recall: number | null
  readonly trainingMs: number
  /** Consecutive local days with a finished session, ending today (or yesterday). */
  readonly streakDays: number
  readonly recent: readonly SessionResult[]
}

function dayIndex(timestamp: number): number {
  const date = new Date(timestamp)
  return Math.floor(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86_400_000)
}

export function computeStreak(timestamps: readonly number[], now: number): number {
  const days = new Set(timestamps.map((value) => Math.round(dayIndex(value))))
  let day = Math.round(dayIndex(now))
  if (!days.has(day)) day -= 1
  let streak = 0
  while (days.has(day)) {
    streak += 1
    day -= 1
  }
  return streak
}

export function computeHomeStats(results: readonly SessionResult[], now: number = Date.now(), recentCount = 4): HomeStats | null {
  if (results.length === 0) return null
  let positions = 0
  let trainingMs = 0
  let weighted = 0
  let weight = 0
  for (const result of results) {
    positions += result.stats.positions
    trainingMs += Math.max(0, result.stats.durationMs)
    if (result.stats.recallAccuracy !== null && result.stats.positions > 0) {
      weighted += result.stats.recallAccuracy * result.stats.positions
      weight += result.stats.positions
    }
  }
  const recent = [...results].sort((a, b) => b.endedAt - a.endedAt).slice(0, recentCount)
  return {
    sessions: results.length,
    positions,
    recall: weight > 0 ? weighted / weight : null,
    trainingMs,
    streakDays: computeStreak(
      results.map((result) => result.endedAt),
      now,
    ),
    recent,
  }
}
