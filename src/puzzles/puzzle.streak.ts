/**
 * Puzzle streak: puzzles solved in a row on the FIRST attempt (no wrong move, no hint, no
 * solution), in the order the puzzles were first tried. Retrying a puzzle later never counts, so
 * the streak is the same on every device (the records are synced).
 *
 * One miss does not end it: the streak FREEZES. The next first-try solve thaws it without adding
 * to it; a second miss while frozen ends it (back to 0).
 */
import type { PuzzleRecords } from './puzzle.progress'

export interface PuzzleStreak {
  /** The run that is still going (0 when there is none). */
  readonly current: number
  /** True after one miss: the next solve thaws it, the next miss ends it. */
  readonly frozen: boolean
  /** The longest run so far. */
  readonly best: number
}

export const NO_STREAK: PuzzleStreak = { current: 0, frozen: false, best: 0 }

/** One more first attempt. */
export function nextStreak(streak: PuzzleStreak, solved: boolean): PuzzleStreak {
  if (solved) {
    if (streak.frozen) return { ...streak, frozen: false }
    const current = streak.current + 1
    return { current, frozen: false, best: Math.max(streak.best, current) }
  }
  if (streak.current === 0) return streak
  if (streak.frozen) return { ...streak, current: 0, frozen: false }
  return { ...streak, frozen: true }
}

export function puzzleStreak(records: PuzzleRecords): PuzzleStreak {
  const ordered = Object.entries(records).sort(([idA, a], [idB, b]) => a.at - b.at || idA.localeCompare(idB))
  let streak = NO_STREAK
  for (const [, record] of ordered) streak = nextStreak(streak, record.first === 'solved')
  return streak
}

/** Streak stages: at each one the flame levels up (colour, size, more tongues). */
export const STREAK_STAGES = [10, 25, 50, 75, 100] as const

/** 0 below 10, then 1 to 5 for each stage reached. */
export function streakTier(current: number): number {
  return STREAK_STAGES.filter((stage) => current >= stage).length
}

/**
 * The celebration a streak value earns when it is reached: a burst over the board at every stage
 * (10, 25, 50, 75, 100, then every 100), a smaller card in the panel at 3, 5 and the other fives.
 */
export type StreakMilestone = 'board' | 'panel' | null

export function streakMilestone(current: number): StreakMilestone {
  if ((STREAK_STAGES as readonly number[]).includes(current) || (current > 100 && current % 100 === 0)) return 'board'
  if (current === 3 || (current > 0 && current % 5 === 0)) return 'panel'
  return null
}
