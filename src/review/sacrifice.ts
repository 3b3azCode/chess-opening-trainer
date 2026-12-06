/**
 * Material investment of a move, from the rules only (no engine): how much material the mover
 * gives up once all capture sequences settle (a capture-only quiescence search). Used as ONE of
 * several conditions for Brilliant; it never decides a classification alone.
 */
import { Chess } from 'chess.js'

const VALUE: Record<string, number> = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 0 }
const MAX_CAPTURE_DEPTH = 8

function balance(chess: Chess): number {
  // Material of the side to move minus the opponent's, from the board only.
  const turn = chess.turn()
  let total = 0
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece !== null) total += (piece.color === turn ? 1 : -1) * (VALUE[piece.type] ?? 0)
    }
  }
  return total
}

function quiesce(chess: Chess, depth: number, alphaIn: number, beta: number): number {
  const stand = balance(chess)
  if (stand >= beta) return beta
  if (depth === 0) return stand
  let alpha = Math.max(alphaIn, stand)
  for (const move of chess.moves({ verbose: true })) {
    if (move.captured === undefined) continue
    chess.move(move)
    const score = -quiesce(chess, depth - 1, -beta, -alpha)
    chess.undo()
    if (score >= beta) return beta
    if (score > alpha) alpha = score
  }
  return alpha
}

/** Centipawn-like material the mover invests with this move (0 when none). */
export function materialInvested(fenBefore: string, uci: string): number {
  try {
    const chess = new Chess(fenBefore)
    const before = balance(chess)
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    const after = -quiesce(chess, MAX_CAPTURE_DEPTH, -100_000, 100_000)
    return Math.max(0, before - after)
  } catch {
    return 0
  }
}
