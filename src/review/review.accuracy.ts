/**
 * Accuracy (0–100), calibrated on Chess.com's Game Review.
 *
 * Per move: points = 100 · e^(−decay · loss), where loss is the expected points the move lost. The
 * expected-points curve is the same for every rating here (win-probability.ts explains the scale):
 * Chess.com's accuracies follow one curve, only its verdicts follow the rating.
 *
 * Accuracy = 100 − stretch · (100 − mean points), limited to 0–100. A move that loses nothing is 100.
 *
 * Chess.com's formula is not published, so the three constants were fitted to the accuracies its
 * review screen shows, on Chess.com's own evaluations: 124 players in 62 games, mean difference 2.0
 * points (games left out of each fit). With this app's Stockfish the mean difference is about 3.
 * Details: IMPLEMENTATION_STATUS.md "Accuracy closer to Chess.com: algorithm v4".
 */
import type { Color } from '@/chess'
import type { WhiteScore } from '@/engine/engine.types'
import { calibrated, expectedPointsAt } from './win-probability'

export const ACCURACY_MODEL = { multiplier: 0.00257, decay: 4.85, stretch: 2.31 } as const

export interface GameAccuracy {
  readonly w: number | null
  readonly b: number | null
  /** Per-move accuracy, index k = move from position k to k+1 (null when an eval is missing). */
  readonly moves: readonly (number | null)[]
}

const stretched = (points: number): number => Math.max(0, 100 - ACCURACY_MODEL.stretch * (100 - points))
const movePoints = (loss: number): number => 100 * Math.exp(-ACCURACY_MODEL.decay * Math.max(0, loss))

/** Accuracy of one move from the expected points it lost. */
export function moveAccuracy(loss: number): number {
  return stretched(movePoints(loss))
}

/** The mean is taken before the 0 limit, so a blunder costs its full weight. */
function combine(points: readonly number[]): number | null {
  if (points.length === 0) return null
  return stretched(points.reduce((sum, value) => sum + value, 0) / points.length)
}

/** Accuracy of both players from the engine's evaluations. */
export function gameAccuracy(evals: readonly (WhiteScore | null)[], startColor: Color): GameAccuracy {
  return accuracyOnScale(
    evals.map((score) => (score === null ? null : calibrated(score))),
    startColor,
  )
}

/**
 * The same for scores already on the calibrated scale.
 * @param evals evaluation of every position, starting with the one BEFORE the first move
 *   (length = plies + 1); null when that position has no evaluation.
 * @param startColor the side that played the first move.
 */
export function accuracyOnScale(evals: readonly (WhiteScore | null)[], startColor: Color): GameAccuracy {
  const values: Record<Color, number[]> = { w: [], b: [] }
  const moves: (number | null)[] = []
  for (let i = 0; i + 1 < evals.length; i += 1) {
    const color: Color = (i % 2 === 0) === (startColor === 'w') ? 'w' : 'b'
    const before = evals[i] ?? null
    const after = evals[i + 1] ?? null
    if (before === null || after === null) {
      moves.push(null)
      continue
    }
    const k = ACCURACY_MODEL.multiplier
    const points = movePoints(expectedPointsAt(before, color, k) - expectedPointsAt(after, color, k))
    moves.push(stretched(points))
    values[color].push(points)
  }
  return { w: combine(values.w), b: combine(values.b), moves }
}
