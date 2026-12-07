/**
 * Review summary: category counts per player and the player accuracy.
 *
 * Accuracy is computed by review.accuracy.ts (Lichess's published method, validated against
 * Lichess's own numbers) over the whole evaluation sequence. It is shown as unavailable (null)
 * when fewer than MIN_ACCURACY_MOVES of the player's moves have an accuracy value or when fewer
 * than half of the player's moves could be evaluated.
 */
import type { Color } from '@/chess'
import { REVIEW_CATEGORIES } from './review.types'
import type { CategoryCounts, PlayerSummary, ReviewCategory, ReviewedMove, ReviewSummary } from './review.types'

export const MIN_ACCURACY_MOVES = 3

const emptyCounts = (): Record<ReviewCategory, number> =>
  Object.fromEntries(REVIEW_CATEGORIES.map((category) => [category, 0])) as Record<ReviewCategory, number>

export interface SummaryOptions {
  /** false when the opening dataset could not be loaded: Book then shows "not evaluated". */
  readonly bookSupported: boolean
  /** Game accuracy per color from review.accuracy.ts (null = not computable). */
  readonly accuracy: { readonly w: number | null; readonly b: number | null }
}

export function summarize(moves: readonly ReviewedMove[], options: SummaryOptions): ReviewSummary {
  const build = (color: Color): PlayerSummary => {
    const mine = moves.filter((move) => move.color === color)
    const counts = emptyCounts()
    let unclassified = 0
    let withAccuracy = 0
    for (const move of mine) {
      if (move.category === 'unclassified') unclassified += 1
      else counts[move.category] += 1
      if (move.accuracy !== null) withAccuracy += 1
    }
    const reliable = withAccuracy >= MIN_ACCURACY_MOVES && withAccuracy * 2 >= mine.length
    const raw = options.accuracy[color]
    return {
      counts: counts as CategoryCounts,
      unclassified,
      accuracy: reliable && raw !== null ? Math.round(raw * 10) / 10 : null,
      accuracyMoves: withAccuracy,
    }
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
