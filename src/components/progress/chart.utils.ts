/** Pure helpers of the progress charts. */
import type { MasteryLevel, MasterySummary } from '@/progress'

export const percent = (ratio: number): number => Math.round(ratio * 100)

/** Smallest "clean" axis maximum (1, 2, 5 x 10^n) at or above the value; at least 4. */
export function niceMax(value: number): number {
  if (value <= 4) return 4
  const power = 10 ** Math.floor(Math.log10(value))
  for (const step of [1, 2, 5, 10]) if (step * power >= value) return step * power
  return 10 * power
}

/** Local YYYY-MM-DD -> Date at local noon (safe for formatting). */
export function dayToDate(day: string): Date {
  const [y, mo, d] = day.split('-').map(Number)
  return new Date(y ?? 1970, (mo ?? 1) - 1, d ?? 1, 12)
}

/** Positions of a scope per level ("new" = never practised). */
export function levelCounts(summary: MasterySummary): Record<MasteryLevel, number> {
  return {
    mastered: summary.mastered,
    reviewing: summary.reviewing,
    learning: summary.learning,
    new: Math.max(0, summary.total - summary.seen),
  }
}

