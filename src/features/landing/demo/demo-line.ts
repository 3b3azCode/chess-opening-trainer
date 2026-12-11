/**
 * Frames for the landing-page demo boards. A line of SAN moves is replayed with chess.js (so
 * every demo position is legal and real), and each piece keeps a stable id from its starting
 * square, which lets the board animate a piece sliding instead of re-drawing the position.
 */
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import type { PieceCode } from '@/themes/theme.types'
import { pieceCode } from '@/themes'

export interface DemoPiece {
  readonly id: string
  readonly code: PieceCode
  readonly square: Square
}

export interface DemoFrame {
  /** Plies played (0 = the start position). */
  readonly ply: number
  readonly pieces: readonly DemoPiece[]
  /** The move that produced this frame, or null for the start. */
  readonly move: { readonly from: Square; readonly to: Square; readonly san: string } | null
  readonly fen: string
}

function piecesOf(chess: Chess): DemoPiece[] {
  const out: DemoPiece[] = []
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell !== null) out.push({ id: cell.square, code: pieceCode(cell.color, cell.type), square: cell.square })
    }
  }
  return out
}

/** Builds one frame per ply. Throws on an illegal move: demo lines are fixed data, checked by tests. */
export function buildFrames(sans: readonly string[], startFen?: string): DemoFrame[] {
  const chess = startFen === undefined ? new Chess() : new Chess(startFen)
  let pieces = piecesOf(chess)
  const frames: DemoFrame[] = [{ ply: 0, pieces, move: null, fen: chess.fen() }]
  sans.forEach((san, index) => {
    const move = chess.move(san)
    const next = pieces
      // The captured piece leaves (en passant: it stands beside the destination).
      .filter((piece) => {
        if (move.isEnPassant()) return piece.square !== `${move.to[0]}${move.from[1]}`
        return move.captured === undefined || piece.square !== move.to
      })
      .map((piece) => {
        if (piece.square === move.from) {
          const code = move.promotion === undefined ? piece.code : pieceCode(move.color, move.promotion)
          return { ...piece, square: move.to, code }
        }
        if (move.isKingsideCastle() || move.isQueensideCastle()) {
          const rank = move.from[1]
          const [rookFrom, rookTo] = move.isKingsideCastle() ? [`h${rank}`, `f${rank}`] : [`a${rank}`, `d${rank}`]
          if (piece.square === rookFrom) return { ...piece, square: rookTo as Square }
        }
        return piece
      })
    pieces = next
    frames.push({ ply: index + 1, pieces, move: { from: move.from, to: move.to, san: move.san }, fen: chess.fen() })
  })
  return frames
}

/** "1. e4", "1… e5": the move number label of a ply in a line that starts from move 1 with White. */
export function moveLabel(ply: number, san: string): string {
  const number = Math.ceil(ply / 2)
  return ply % 2 === 1 ? `${number}. ${san}` : `${number}… ${san}`
}

/** Column and row (0 = top) of a square from White's side. */
export function squareXY(square: Square): readonly [number, number] {
  return [square.charCodeAt(0) - 97, 8 - Number(square[1])]
}
