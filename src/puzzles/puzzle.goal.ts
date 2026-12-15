/**
 * What a puzzle asks for, worked out from the Lichess data itself (never invented):
 * - a mateInN theme: checkmate in N moves;
 * - otherwise the material the solver gains over the whole solution (chess.js replay,
 *   standard piece values): the queen when the solver takes it and gains 5 or more,
 *   material when the gain is 2 or more;
 * - otherwise (Lichess "advantage", "crushing", "equality" or defensive puzzles): the best move.
 */
import { Chess } from 'chess.js'
import { materialBalance } from '@/chess'
import type { Puzzle } from './puzzles'

export type PuzzleGoal =
  | { readonly kind: 'mate'; readonly moves: number }
  | { readonly kind: 'queen' }
  | { readonly kind: 'material' }
  | { readonly kind: 'best' }

const cache = new Map<string, PuzzleGoal>()

export function puzzleGoal(puzzle: Puzzle): PuzzleGoal {
  const known = cache.get(puzzle.id)
  if (known !== undefined) return known
  const goal = computeGoal(puzzle)
  cache.set(puzzle.id, goal)
  return goal
}

function computeGoal(puzzle: Puzzle): PuzzleGoal {
  const mateTheme = puzzle.themes.find((theme) => /^mateIn\d$/.test(theme))
  if (mateTheme !== undefined) return { kind: 'mate', moves: Number(mateTheme.slice(6)) }
  if (puzzle.themes.includes('mate')) return { kind: 'mate', moves: Math.ceil((puzzle.moves.length - 1) / 2) }

  const chess = new Chess(puzzle.fen)
  const play = (uci: string) => chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  const [first, ...solution] = puzzle.moves
  if (first === undefined) return { kind: 'best' }
  play(first)
  const sign = puzzle.solver === 'w' ? 1 : -1
  const start = materialBalance(chess.fen())
  let tookQueen = false
  for (const uci of solution) {
    const move = play(uci)
    if (move.color === puzzle.solver && move.captured === 'q') tookQueen = true
  }
  const gain = (materialBalance(chess.fen()) - start) * sign
  if (tookQueen && gain >= 5) return { kind: 'queen' }
  if (gain >= 2) return { kind: 'material' }
  return { kind: 'best' }
}
