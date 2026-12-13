/**
 * Engine score → expected points (EP, 0 to 1), used by review classification and accuracy.
 *
 *   EP(cp) = 1 / (1 + e^(−k · calibrated cp))
 *
 * Calibrated: in the same position Stockfish 19 gives bigger numbers than the engine of Chess.com's
 * Game Review once one side is clearly ahead (+6.2 here is about +4.0 there). Every constant of the
 * review was measured on Chess.com's numbers, so scores are first put on that scale
 * (`calibratedCp`, fitted on 3,449 positions of 60 games; the mean difference in expected points
 * falls from 0.039 to 0.013). The evaluations the app SHOWS are always Stockfish's own.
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
/** Slopes of the scale between its two knots (in pawns). */
const SCALE = { first: 0.82, second: 6.15, near: 1.15, middle: 0.57, far: 0.945 } as const

/** A Stockfish 19 score in centipawns on the scale of Chess.com's Game Review. */
export function calibratedCp(cp: number): number {
  const pawns = Math.abs(cp) / 100
  const near = Math.min(pawns, SCALE.first)
  const middle = Math.max(0, Math.min(pawns, SCALE.second) - SCALE.first)
  const far = Math.max(0, pawns - SCALE.second)
  return Math.sign(cp) * 100 * (SCALE.near * near + SCALE.middle * middle + SCALE.far * far)
}

export const RATING_CURVE = { base: -0.001, perPoint: 3.25e-6, floor: 0.0028 } as const

/** k of the expected-points curve for a player's rating (null = unknown). */
export function multiplierFor(rating: number | null): number {
  if (rating === null) return DEFAULT_MULTIPLIER
  return Math.max(RATING_CURVE.floor, RATING_CURVE.base + RATING_CURVE.perPoint * rating)
}

/** Expected points (0–1) of `color` on the curve with multiplier `k`, for a White-view score already on the calibrated scale. */
export function expectedPointsAt(score: WhiteScore, color: Color, k: number): number {
  if (score.kind === 'mate') return score.winner === color ? 1 : 0
  return 1 / (1 + Math.exp(-k * (color === 'w' ? score.cp : -score.cp)))
}

/** The same score on the calibrated scale. */
export function calibrated(score: WhiteScore): WhiteScore {
  return score.kind === 'mate' ? score : { kind: 'cp', cp: calibratedCp(score.cp) }
}

/** Expected points (0–1) of `color` for a White-view engine score; forced mates are certain. */
export function expectedPointsFor(score: WhiteScore, color: Color, rating: number | null = null): number {
  return expectedPointsAt(calibrated(score), color, multiplierFor(rating))
}
