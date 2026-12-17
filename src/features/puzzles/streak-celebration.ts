/** The streak celebration being shown (raised by the page when a puzzle's first attempt ends). */
import { create } from 'zustand'
import type { PuzzleStreak, StreakMilestone } from '@/puzzles/puzzle.streak'
import { nextStreak, streakMilestone } from '@/puzzles/puzzle.streak'

export interface Celebration {
  readonly kind: Exclude<StreakMilestone, null>
  readonly count: number
  /** New for every celebration, so the same number twice still replays. */
  readonly key: number
}

export const useCelebration = create<{ current: Celebration | null }>(() => ({ current: null }))
let nextKey = 0

/** The page calls this when a puzzle's first attempt ends; it celebrates a milestone if one is reached. */
export function celebrateStreak(before: PuzzleStreak, solved: boolean): void {
  const after = nextStreak(before, solved)
  if (after.current <= before.current) return
  const kind = streakMilestone(after.current)
  if (kind !== null) useCelebration.setState({ current: { kind, count: after.current, key: ++nextKey } })
}

/** TEST ONLY */
export function resetStreakCelebrationForTests(): void {
  useCelebration.setState({ current: null })
}
