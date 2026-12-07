/**
 * Engine score → winning chances. The single normalization used by review classification and
 * accuracy (no other score mapping is used in src/review).
 *
 * Source (verified 2026-12-07 from the public code, not recalled):
 *   scalachess core/src/main/scala/eval.scala
 *     Cp.CEILING = 1000; ceiled clamps cp to [-1000, 1000]
 *     winningChances(cp) = 2 / (1 + exp(-0.00368208 * cp)) - 1        (in [-1, 1])
 *     WinPercent.fromCentiPawns(cp) = 50 + 50 * winningChances(cp.ceiled)  (in [0, 100])
 *     WinPercent.fromMate(mate) = fromCentiPawns(±CEILING)
 *   The multiplier was fitted by Lichess on real games (lichess-org/lila PR 11148).
 *
 * Chess.com's "Expected Points" are a win-probability model of the same kind but depend on the
 * players' ratings, and that model is NOT published. This project uses the Lichess curve as a
 * documented, rating-independent approximation of Expected Points: EP = WinPercent / 100.
 *
 * Mates:
 * - For ACCURACY we follow Lichess exactly (mate = ±1000 cp → 97.6 % / 2.4 %), so the
 *   implementation can be validated against Lichess's own numbers.
 * - For CLASSIFICATION a forced mate is a certain result: EP 1 (mover mates) or 0 (mover gets
 *   mated). Otherwise walking from "mate in 3" into "+9" would be a zero-loss move.
 *
 * Scores here are always from the MOVER's (side that just moved / side to move) point of view.
 */
import type { Color } from '@/chess'
import type { WhiteScore } from '@/engine/engine.types'
import type { MoverScore } from '@/training/move-classification.types'

export const WIN_PERCENT_MULTIPLIER = -0.00368208
export const CP_CEILING = 1000

export function clampCp(cp: number): number {
  return Math.max(-CP_CEILING, Math.min(CP_CEILING, cp))
}

/** Lichess win percent (0–100) of a centipawn score, after the ±1000 cp ceiling. */
export function winPercentFromCp(cp: number): number {
  const chances = 2 / (1 + Math.exp(WIN_PERCENT_MULTIPLIER * clampCp(cp))) - 1
  return 50 + 50 * Math.max(-1, Math.min(1, chances))
}

/** Centipawns as Lichess forces them for win percent: forced mates become ±CEILING. */
export function forcedCp(score: MoverScore): number {
  if (score.kind === 'cp') return clampCp(score.cp)
  return score.moves >= 0 ? CP_CEILING : -CP_CEILING
}

/** Lichess win percent of a mover score (mate = ±ceiling). Used by accuracy. */
export function winPercent(score: MoverScore): number {
  return winPercentFromCp(forcedCp(score))
}

/** Expected points (0–1) for classification: a forced mate is a certain result. */
export function expectedPoints(score: MoverScore): number {
  if (score.kind === 'mate') return score.moves >= 0 ? 1 : 0
  return winPercentFromCp(score.cp) / 100
}

/** Expected points lost by the played move compared with the best move (>= 0). */
export function expectedPointsLoss(best: MoverScore, played: MoverScore): number {
  return Math.max(0, expectedPoints(best) - expectedPoints(played))
}

// ------------------------------------------------------------------ White-view helpers
// The review pipeline stores White-view scores (WhiteScore keeps the winner of a mate explicit,
// so "mate in 0" can never lose its sign the way a negated mover score could).

/** Lichess win percent (0–100) for White of a White-view score (mate = ±ceiling). */
export function whiteWinPercent(score: WhiteScore): number {
  if (score.kind === 'mate') return winPercentFromCp(score.winner === 'w' ? CP_CEILING : -CP_CEILING)
  return winPercentFromCp(score.cp)
}

/** Expected points (0–1) of `color` for a White-view score; forced mates are certain. */
export function expectedPointsFor(score: WhiteScore, color: Color): number {
  if (score.kind === 'mate') return score.winner === color ? 1 : 0
  return winPercentFromCp(color === 'w' ? score.cp : -score.cp) / 100
}
