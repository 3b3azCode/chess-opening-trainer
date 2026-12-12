import { describe, expect, it } from 'vitest'
import { computeHomeStats } from '@/features/home/homeStats'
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

describe('computeHomeStats', () => {
  it('returns null without data (the page shows an empty state, never zeros dressed up as stats)', () => {
    expect(computeHomeStats([])).toBeNull()
  })

  it('sums positions and time, weights recall by positions and skips sessions without one', () => {
    const stats = computeHomeStats([session('a', NOW, 10, 0.5), session('b', NOW - DAY, 30, 1), session('c', NOW - DAY, 5, null)])
    expect(stats).toMatchObject({ sessions: 3, positions: 45, trainingMs: 180_000 })
    expect(stats?.recall).toBeCloseTo((10 * 0.5 + 30 * 1) / 40)
  })

  it('lists the most recent sessions first', () => {
    const stats = computeHomeStats([session('old', NOW - 5 * DAY, 1, 1), session('new', NOW, 1, 1), session('mid', NOW - DAY, 1, 1)], 2)
    expect(stats?.recent.map((r) => r.id)).toEqual(['new', 'mid'])
  })
})
