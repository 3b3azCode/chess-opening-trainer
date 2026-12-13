/**
 * Engine score → expected points (EP, 0 to 1). The single normalization used by review
 * classification and accuracy (no other score mapping is used in src/review).
 *
 *   EP(cp) = 1 / (1 + e^(−k · cp))
 *
 * k depends on the rating of the player who moves: +2 is a near-certain win for a master and
 * much less certain for a beginner. Chess.com says its Expected Points depend on rating but does
 * not publish the curve, so it was measured (2026-12-13): 24 Chess.com Game Reviews, 1,332 moves,
 * players rated 382 to 3452. With k = −0.001 + 3.25e−6 · rating (floor 0.0028) and Chess.com's
 * published loss bands, 83 % of its Excellent-to-Blunder verdicts are reproduced from its own
 * evaluations (about 75 % around 700 and 47 % above 2000 with the fixed curve used before).
 * Details: IMPLEMENTATION_STATUS.md "Ratings calibrated on Chess.com".
 *
 * Without a rating, k is Lichess's published multiplier (scalachess eval.scala, 0.00368208),
 * which the formula reaches at a rating of about 1440.
 *
 * A forced mate is a certain result: EP 1 (mover mates) or 0 (mover gets mated).
 */
import type { Color } from '@/chess'
import type { WhiteScore } from '@/engine/engine.types'

export const DEFAULT_MULTIPLIER = 0.00368208
export const RATING_CURVE = { base: -0.001, perPoint: 3.25e-6, floor: 0.0028 } as const

/** k of the expected-points curve for a player's rating (null = unknown). */
export function multiplierFor(rating: number | null): number {
  if (rating === null) return DEFAULT_MULTIPLIER
  return Math.max(RATING_CURVE.floor, RATING_CURVE.base + RATING_CURVE.perPoint * rating)
}

/** Expected points (0–1) of `color` for a White-view score; forced mates are certain. */
export function expectedPointsFor(score: WhiteScore, color: Color, rating: number | null = null): number {
  if (score.kind === 'mate') return score.winner === color ? 1 : 0
  return 1 / (1 + Math.exp(-multiplierFor(rating) * (color === 'w' ? score.cp : -score.cp)))
}
