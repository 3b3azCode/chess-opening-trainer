/**
 * Puzzle streak: puzzles solved in a row on the FIRST attempt (no wrong move, no hint, no
 * solution), in the order the puzzles were first tried. Retrying a puzzle later never counts, so
 * the streak is the same on every device (the records are synced).
 */
import type { PuzzleRecords } from './puzzle.progress'

export interface PuzzleStreak {
  /** The run that is still going (0 after a miss). */
  readonly current: number
  /** The longest run so far. */
  readonly best: number
}

export function puzzleStreak(records: PuzzleRecords): PuzzleStreak {
  const ordered = Object.entries(records).sort(([idA, a], [idB, b]) => a.at - b.at || idA.localeCompare(idB))
  let current = 0
  let best = 0
  for (const [, record] of ordered) {
    current = record.first === 'solved' ? current + 1 : 0
    best = Math.max(best, current)
  }
  return { current, best }
}
