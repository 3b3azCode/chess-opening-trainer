/**
 * Review accuracy and summary methodology (original, transparent, NOT Chess.com's algorithm).
 *
 * Per move: both the best line and the played move are scored from the mover's point of view
 * (real Stockfish scores at the review depth). Each score is mapped to a bounded value
 *   v = tanh(cp / 400)            (centipawns)      v = +1 / -1   (forced mate for / against)
 * and the move's loss is L = max(0, v_best - v_played) in [0, 2].
 * Move accuracy = 100 * exp(-L). Examples at an equal position: 50 cp loss ≈ 88, 100 cp ≈ 78,
 * 300 cp ≈ 53, walking into a forced mate ≈ 14. The constants are fixed choices for readability,
 * not fitted to any external data, and the numbers are NOT winning probabilities.
 *
 * Player accuracy = arithmetic mean of that player's move accuracies. Excluded: forced moves
 * (one legal move) and unclassified moves. Shown as "unavailable" (null) when fewer than 3
 * moves count or fewer than half of the player's moves could be evaluated.
 */
import type { Color } from '@/chess'
import type { MoverScore } from '@/training/move-classification.types'
import { REVIEW_CATEGORIES } from './review.types'
import type { CategoryCounts, PlayerSummary, ReviewCategory, ReviewedMove, ReviewSummary } from './review.types'

export const MIN_ACCURACY_MOVES = 3

export function boundedValue(score: MoverScore): number {
  if (score.kind === 'mate') return score.moves >= 0 ? 1 : -1
  return Math.tanh(score.cp / 400)
}

/** Move accuracy 0–100 from the best and played mover scores. */
export function moveAccuracy(best: MoverScore, played: MoverScore): number {
  const loss = Math.max(0, boundedValue(best) - boundedValue(played))
  return 100 * Math.exp(-loss)
}

export interface AccuracySample {
  readonly best: MoverScore
  readonly played: MoverScore
}

export function playerAccuracy(samples: readonly AccuracySample[], totalMoves: number): number | null {
  if (samples.length < MIN_ACCURACY_MOVES || samples.length * 2 < totalMoves) return null
  const sum = samples.reduce((acc, sample) => acc + moveAccuracy(sample.best, sample.played), 0)
  return Math.round((sum / samples.length) * 10) / 10
}

const emptyCounts = (): Record<ReviewCategory, number> =>
  Object.fromEntries(REVIEW_CATEGORIES.map((category) => [category, 0])) as Record<ReviewCategory, number>

export interface SummaryOptions {
  /** false when the opening dataset could not be loaded: Book then shows "not evaluated". */
  readonly bookSupported: boolean
  /** Mover-view samples per move (null when the move had no usable evaluation). */
  readonly samples: ReadonlyMap<number, AccuracySample>
}

export function summarize(moves: readonly ReviewedMove[], options: SummaryOptions): ReviewSummary {
  const build = (color: Color): PlayerSummary => {
    const mine = moves.filter((move) => move.color === color)
    const counts = emptyCounts()
    let unclassified = 0
    const samples: AccuracySample[] = []
    for (const move of mine) {
      if (move.category === 'unclassified') unclassified += 1
      else counts[move.category] += 1
      const sample = options.samples.get(move.ply)
      if (sample !== undefined && !move.forced && move.category !== 'unclassified') samples.push(sample)
    }
    const accuracy = playerAccuracy(samples, mine.length)
    return { counts: counts as CategoryCounts, unclassified, accuracy, accuracyMoves: samples.length }
  }
  return {
    w: build('w'),
    b: build('b'),
    supported: Object.fromEntries(REVIEW_CATEGORIES.map((category) => [category, category === 'book' ? options.bookSupported : true])) as Record<
      ReviewCategory,
      boolean
    >,
  }
}

/** Moves of one player in one category, in game order (the single source for counts AND navigation). */
export function matchingMoves(moves: readonly ReviewedMove[], color: Color, category: ReviewCategory): readonly ReviewedMove[] {
  return moves.filter((move) => move.color === color && move.category === category)
}
