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
  readonly recent: readonly SessionResult[]
}

export function computeHomeStats(results: readonly SessionResult[], recentCount = 4): HomeStats | null {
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
    recent,
  }
}
