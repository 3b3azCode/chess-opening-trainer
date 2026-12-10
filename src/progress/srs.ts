/**
 * Spaced repetition scheduler: an SM-2 variant adapted to opening recall (original project
 * rules, documented in IMPLEMENTATION_STATUS.md "Phase 7"). Pure and framework-free.
 *
 * Input is the REAL outcome of a trainee decision position (never a self-rating):
 *   first-try   -> grade 5 (recalled at once, no help)
 *   after-retry -> grade 3 (recalled after a wrong attempt: a pass, but a hard one)
 *   hinted      -> grade 2 (needed a hint: a failure)
 *   revealed    -> grade 1 (answer shown: a failure)
 *   unresolved  -> no grade (the position was never answered; the card is left unchanged)
 *
 * Passing review (grade >= 3):
 *   repetition 1 -> 1 day, repetition 2 -> 3 days (2 when hard),
 *   later       -> previous interval x ease (x 1.2 when hard, always at least +1 day).
 *   Intervals are capped at MAX_INTERVAL_DAYS.
 * Failing review (grade < 3): the card lapses (when it had been learned), repetitions restart
 *   and it is due again after RELEARN_MS (same day).
 * Early review: a PASS before the due time does not lengthen the interval (being primed in the
 *   same session proves nothing about long-term memory); a FAIL always counts.
 * Ease starts at 2.5, stays within [1.3, 3.0] and changes by grade: 5 +0.10, 3 -0.14, fail -0.20.
 */
import type { PositionOutcome } from '@/training/training.types'

export const DAY_MS = 86_400_000
export const RELEARN_MS = 10 * 60_000
export const INITIAL_EASE = 2.5
export const MIN_EASE = 1.3
export const MAX_EASE = 3.0
export const MAX_INTERVAL_DAYS = 365
/** Interval (days) from which a position counts as mastered. */
export const MASTERED_INTERVAL_DAYS = 21

export type Grade = 1 | 2 | 3 | 5

export interface SrsState {
  /** Ease factor (interval multiplier). */
  readonly ease: number
  /** Current interval in days (0 while learning or relearning). */
  readonly intervalDays: number
  /** Consecutive passing reviews since the last failure. */
  readonly repetitions: number
  /** Times the card was failed after having been learned. */
  readonly lapses: number
  readonly dueAt: number
  readonly lastReviewedAt: number
  readonly lastGrade: Grade
}

export function gradeOf(outcome: PositionOutcome): Grade | null {
  switch (outcome) {
    case 'first-try':
      return 5
    case 'after-retry':
      return 3
    case 'hinted':
      return 2
    case 'revealed':
      return 1
    case 'unresolved':
      return null
  }
}

export const isPass = (grade: Grade): boolean => grade >= 3

/** The lower grade of two (used when a position was answered more than once in one session). */
export function worseGrade(a: Grade | null, b: Grade | null): Grade | null {
  if (a === null) return b
  if (b === null) return a
  return a < b ? a : b
}

function nextEase(ease: number, grade: Grade): number {
  const delta = grade === 5 ? 0.1 : grade === 3 ? -0.14 : -0.2
  return Math.round(Math.min(MAX_EASE, Math.max(MIN_EASE, ease + delta)) * 100) / 100
}

/** Schedules one review. `previous` is null for a position seen for the first time. */
export function schedule(previous: SrsState | null, grade: Grade, now: number): SrsState {
  if (previous === null) {
    const ease = nextEase(INITIAL_EASE, grade)
    if (!isPass(grade)) {
      return { ease, intervalDays: 0, repetitions: 0, lapses: 0, dueAt: now + RELEARN_MS, lastReviewedAt: now, lastGrade: grade }
    }
    return { ease, intervalDays: 1, repetitions: 1, lapses: 0, dueAt: now + DAY_MS, lastReviewedAt: now, lastGrade: grade }
  }

  if (!isPass(grade)) {
    return {
      ease: nextEase(previous.ease, grade),
      intervalDays: 0,
      repetitions: 0,
      lapses: previous.repetitions > 0 ? previous.lapses + 1 : previous.lapses,
      dueAt: now + RELEARN_MS,
      lastReviewedAt: now,
      lastGrade: grade,
    }
  }

  // A pass before the due time: keep the schedule (ease and interval unchanged).
  if (now < previous.dueAt && previous.repetitions > 0) {
    return { ...previous, lastReviewedAt: now, lastGrade: grade }
  }

  const hard = grade === 3
  const repetitions = previous.repetitions + 1
  let intervalDays: number
  if (repetitions === 1) intervalDays = 1
  else if (repetitions === 2) intervalDays = hard ? 2 : 3
  else {
    const base = Math.max(1, previous.intervalDays)
    intervalDays = Math.max(base + 1, Math.round(base * (hard ? 1.2 : previous.ease)))
  }
  intervalDays = Math.min(MAX_INTERVAL_DAYS, intervalDays)
  return {
    ease: nextEase(previous.ease, grade),
    intervalDays,
    repetitions,
    lapses: previous.lapses,
    dueAt: now + intervalDays * DAY_MS,
    lastReviewedAt: now,
    lastGrade: grade,
  }
}

export function isDue(srs: SrsState, now: number): boolean {
  return srs.dueAt <= now
}

/**
 * Memory strength in [0, 1]: 0 when the last review failed, otherwise log-scaled interval
 * (1 day ~ 0.23, 3 days ~ 0.45, 7 days ~ 0.68, 21+ days = 1). A project measure, not a probability.
 */
export function strength(srs: SrsState): number {
  if (!isPass(srs.lastGrade) || srs.intervalDays <= 0) return 0
  return Math.min(1, Math.log(1 + srs.intervalDays) / Math.log(1 + MASTERED_INTERVAL_DAYS))
}

export type MasteryLevel = 'new' | 'learning' | 'reviewing' | 'mastered'

export function masteryLevel(srs: SrsState | null): MasteryLevel {
  if (srs === null) return 'new'
  if (!isPass(srs.lastGrade) || srs.repetitions < 2) return 'learning'
  return srs.intervalDays >= MASTERED_INTERVAL_DAYS ? 'mastered' : 'reviewing'
}
