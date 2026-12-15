/**
 * What a checkmate looks like on the board, computed from the position itself: the winner's king,
 * the mated king, and the empty squares around the mated king that it cannot go to because the
 * winner attacks them, and the line of each checking piece to the mated king. Framework-free.
 */
import { Chess } from 'chess.js'
import type { Color, Square } from './chess.types'
import { findKingSquare } from './position.utils'

export interface CheckmateMarks {
  readonly winner: Color
  readonly winnerKing: Square
  readonly loserKing: Square
  /** Empty neighbours of the mated king attacked by the winner, nearest file first (a to h, rank 1 to 8 order). */
  readonly blockedSquares: readonly Square[]
  /** Each piece giving the mate and the squares strictly between it and the king, from it toward the king (none for a knight, a pawn or a piece next to the king). */
  readonly checks: readonly CheckLine[]
}

export interface CheckLine {
  readonly from: Square
  readonly path: readonly Square[]
}

const FILES = 'abcdefgh'

/** null unless `fen` is a checkmate. */
export function checkmateMarks(fen: string): CheckmateMarks | null {
  let chess: Chess
  try {
    chess = new Chess(fen)
  } catch {
    return null
  }
  if (!chess.isCheckmate()) return null
  const loser = chess.turn()
  const winner: Color = loser === 'w' ? 'b' : 'w'
  const winnerKing = findKingSquare(fen, winner)
  const loserKing = findKingSquare(fen, loser)
  if (winnerKing === null || loserKing === null) return null

  const checks = chess.attackers(loserKing, winner).map((from) => ({ from, path: between(from, loserKing) }))

  // Without the mated king on the board, so a square behind it on the checking line counts too.
  chess.remove(loserKing)
  const file = FILES.indexOf(loserKing[0]!)
  const rank = Number(loserKing[1])
  const blockedSquares: Square[] = []
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue
      const f = file + df
      const r = rank + dr
      if (f < 0 || f > 7 || r < 1 || r > 8) continue
      const square = `${FILES[f]}${r}` as Square
      if (chess.get(square) !== undefined) continue
      if (chess.isAttacked(square, winner)) blockedSquares.push(square)
    }
  }
  return { winner, winnerKing, loserKing, blockedSquares, checks }
}

export interface CheckMarks {
  /** The king in check. */
  readonly king: Square
  readonly checks: readonly CheckLine[]
}

/** null unless the side to move in `fen` is in check (checkmate included). */
export function checkLines(fen: string): CheckMarks | null {
  let chess: Chess
  try {
    chess = new Chess(fen)
  } catch {
    return null
  }
  if (!chess.inCheck()) return null
  const side = chess.turn()
  const king = findKingSquare(fen, side)
  if (king === null) return null
  const checks = chess.attackers(king, side === 'w' ? 'b' : 'w').map((from) => ({ from, path: between(from, king) }))
  return { king, checks }
}

/** Squares strictly between two squares on one rank, file or diagonal (empty otherwise). */
function between(from: Square, to: Square): Square[] {
  const df = FILES.indexOf(to[0]!) - FILES.indexOf(from[0]!)
  const dr = Number(to[1]) - Number(from[1])
  const aligned = df === 0 || dr === 0 || Math.abs(df) === Math.abs(dr)
  const steps = Math.max(Math.abs(df), Math.abs(dr))
  if (!aligned || steps < 2) return []
  const squares: Square[] = []
  for (let i = 1; i < steps; i++) {
    squares.push(`${FILES[FILES.indexOf(from[0]!) + i * Math.sign(df)]}${Number(from[1]) + i * Math.sign(dr)}` as Square)
  }
  return squares
}
