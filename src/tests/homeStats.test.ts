import { describe, expect, it } from 'vitest'
import { computeHomeStats, computeStreak } from '@/features/home/homeStats'
import type { SessionResult } from '@/training/session-summary.service'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 7, 15, 0).getTime()

function session(id: string, endedAt: number, positions: number, recall: number | null, durationMs = 60_000): SessionResult {
  return {
    id,
    endedAt,
    startedAt: endedAt - durationMs,
    stats: { positions, recallAccuracy: recall, durationMs },
  } as unknown as SessionResult
}

describe('computeStreak', () => {
  it('counts consecutive days ending today', () => {
    expect(computeStreak([NOW, NOW - DAY, NOW - 2 * DAY, NOW - 4 * DAY], NOW)).toBe(3)
  })
  it('still counts a streak that ended yesterday, and is 0 after a gap', () => {
    expect(computeStreak([NOW - DAY, NOW - 2 * DAY], NOW)).toBe(2)
    expect(computeStreak([NOW - 3 * DAY], NOW)).toBe(0)
  })
  it('counts several sessions on one day once', () => {
    expect(computeStreak([NOW, NOW - 1000, NOW - 2000], NOW)).toBe(1)
  })
})

describe('computeHomeStats', () => {
  it('returns null without data (the page shows an empty state, never zeros dressed up as stats)', () => {
    expect(computeHomeStats([], NOW)).toBeNull()
  })

  it('sums positions and time, weights recall by positions and skips sessions without one', () => {
    const stats = computeHomeStats([session('a', NOW, 10, 0.5), session('b', NOW - DAY, 30, 1), session('c', NOW - DAY, 5, null)], NOW)
    expect(stats).toMatchObject({ sessions: 3, positions: 45, trainingMs: 180_000, streakDays: 2 })
    expect(stats?.recall).toBeCloseTo((10 * 0.5 + 30 * 1) / 40)
  })

  it('lists the most recent sessions first', () => {
    const stats = computeHomeStats([session('old', NOW - 5 * DAY, 1, 1), session('new', NOW, 1, 1), session('mid', NOW - DAY, 1, 1)], NOW, 2)
    expect(stats?.recent.map((r) => r.id)).toEqual(['new', 'mid'])
  })
})
