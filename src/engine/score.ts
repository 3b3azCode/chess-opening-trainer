/**
 * Evaluation perspective and display helpers.
 *
 * Convention used everywhere in the app:
 * - UCI scores are from the side to move's point of view (that is what Stockfish prints).
 * - Application scores (WhiteScore) are from WHITE's point of view:
 *   +0.50 = White better by about half a pawn, -0.50 = Black better.
 * - Forced mates are never turned into centipawns: they keep the number of moves and the winner.
 * - Board orientation never changes a score; only the bar's drawing is mirrored.
 */
import type { Color } from '@/chess'
import type { UciScore, WhiteScore } from './engine.types'

export function toWhiteScore(score: UciScore, turn: Color): WhiteScore {
  const sign = turn === 'w' ? 1 : -1
  if (score.kind === 'cp') {
    const cp = score.value * sign
    const bound = score.bound === undefined ? undefined : flipBound(score.bound, sign)
    return bound === undefined ? { kind: 'cp', cp: cp === 0 ? 0 : cp } : { kind: 'cp', cp: cp === 0 ? 0 : cp, bound }
  }
  // mate N > 0: side to move mates in N. mate -N / mate 0: side to move gets mated.
  const other: Color = turn === 'w' ? 'b' : 'w'
  const winner: Color = score.value > 0 ? turn : other
  const moves = Math.abs(score.value)
  const bound = score.bound === undefined ? undefined : flipBound(score.bound, sign)
  return bound === undefined ? { kind: 'mate', moves, winner } : { kind: 'mate', moves, winner, bound }
}

function flipBound(bound: 'lower' | 'upper', sign: number): 'lower' | 'upper' {
  if (sign === 1) return bound
  return bound === 'lower' ? 'upper' : 'lower'
}

/** "+0.34", "-1.20", "0.00", "M3" (White mates), "-M3" (Black mates), "#" for mate on board. */
export function formatScore(score: WhiteScore): string {
  if (score.kind === 'mate') {
    if (score.moves === 0) return score.winner === 'w' ? '1-0' : '0-1'
    return `${score.winner === 'w' ? '' : '-'}M${score.moves}`
  }
  const pawns = score.cp / 100
  if (Math.abs(pawns) < 0.005) return '0.00'
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`
}

/** Short label for the narrow evaluation bar: "+0.3", "-12", "M3". */
export function formatScoreShort(score: WhiteScore): string {
  if (score.kind === 'mate') {
    if (score.moves === 0) return '#'
    return `M${score.moves}`
  }
  const pawns = Math.abs(score.cp) / 100
  if (pawns < 0.05) return '0.0'
  return pawns >= 10 ? pawns.toFixed(0) : pawns.toFixed(1)
}

export function describeScore(score: WhiteScore): string {
  if (score.kind === 'mate') {
    const side = score.winner === 'w' ? 'White' : 'Black'
    return score.moves === 0 ? `Checkmate: ${side} has won` : `${side} mates in ${score.moves}`
  }
  if (Math.abs(score.cp) < 5) return 'Equal position (0.00)'
  const side = score.cp > 0 ? 'White' : 'Black'
  return `${side} is better by ${(Math.abs(score.cp) / 100).toFixed(2)} pawns`
}

/**
 * Bar mapping: share of the bar filled by White, in [0, 1].
 *
 * Purely visual and bounded: share = 0.5 + 0.45 * tanh(cp / 400), so centipawn scores fill
 * between 5 % and 95 % and never reach the ends; only forced mates fill the whole bar.
 * This is NOT a calibrated winning probability.
 */
export function whiteShare(score: WhiteScore): number {
  if (score.kind === 'mate') return score.winner === 'w' ? 1 : 0
  return 0.5 + 0.45 * Math.tanh(score.cp / 400)
}
