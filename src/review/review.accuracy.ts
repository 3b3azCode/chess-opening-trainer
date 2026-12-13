/**
 * Accuracy (0–100), calibrated on Chess.com's Game Review.
 *
 * Per move: 100 · e^(−DECAY · loss), where loss is the expected points the move lost
 * (win-probability.ts, on the curve of the mover's rating). A move that loses nothing is 100.
 *
 * Per player: (1 − HARMONIC) · arithmetic mean + HARMONIC · harmonic mean (values floored at 1),
 * so a few big errors pull the score down more than an arithmetic mean alone would.
 *
 * Chess.com's CAPS formula is not published, so the two constants were fitted to the accuracies its
 * review screen shows: 48 players in 24 games, on Chess.com's own evaluations. On 187 other games
 * (374 players), with this app's Stockfish against the accuracies in Chess.com's public API, the mean
 * difference is 5.1 points; the Lichess method used before gave 8.8.
 */
import type { Color } from '@/chess'
import type { WhiteScore } from '@/engine/engine.types'
import { expectedPointsFor } from './win-probability'

export const ACCURACY_MODEL = { decay: 11.35, harmonic: 0.163 } as const

export interface PlayerRatings {
  readonly w: number | null
  readonly b: number | null
}

export interface GameAccuracy {
  readonly w: number | null
  readonly b: number | null
  /** Per-move accuracy, index k = move from position k to k+1 (null when an eval is missing). */
  readonly moves: readonly (number | null)[]
}

export function moveAccuracy(loss: number): number {
  return 100 * Math.exp(-ACCURACY_MODEL.decay * Math.max(0, loss))
}

function combine(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const harmonic = values.length / values.reduce((sum, value) => sum + 1 / Math.max(1, value), 0)
  return (1 - ACCURACY_MODEL.harmonic) * mean + ACCURACY_MODEL.harmonic * harmonic
}

/**
 * @param evals evaluation of every position, starting with the one BEFORE the first move
 *   (length = plies + 1); null when that position has no evaluation.
 * @param startColor the side that played the first move.
 */
export function gameAccuracy(evals: readonly (WhiteScore | null)[], startColor: Color, ratings: PlayerRatings = { w: null, b: null }): GameAccuracy {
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
    const value = moveAccuracy(expectedPointsFor(before, color, ratings[color]) - expectedPointsFor(after, color, ratings[color]))
    moves.push(value)
    values[color].push(value)
  }
  return { w: combine(values.w), b: combine(values.b), moves }
}
