import { Chess, DEFAULT_POSITION, SQUARES, validateFen } from 'chess.js'
import { errorMessage, fail, ok } from './chess.types'
import type {
  CapturedPieces,
  ChessResult,
  Color,
  MoveRecord,
  PieceSymbol,
  PromotionPiece,
  Square,
} from './chess.types'

export const STARTING_FEN: string = DEFAULT_POSITION

export const PIECE_VALUES: Readonly<Record<PieceSymbol, number>> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
}

const SQUARE_SET: ReadonlySet<string> = new Set<string>(SQUARES)

export function isSquare(value: string): value is Square {
  return SQUARE_SET.has(value)
}

export function isPromotionPiece(value: string | undefined): value is PromotionPiece {
  return value === 'q' || value === 'r' || value === 'b' || value === 'n'
}

function isPieceSymbol(value: string): value is PieceSymbol {
  return value === 'p' || value === 'n' || value === 'b' || value === 'r' || value === 'q' || value === 'k'
}

export interface FenFields {
  readonly placement: string
  readonly turn: Color
  readonly castling: string
  readonly enPassant: string
  readonly halfmove: number
  readonly fullmove: number
}

/** Splits a 6-field FEN. Returns null when the shape is wrong (it is NOT a full legality check). */
export function parseFenFields(fen: string): FenFields | null {
  const parts = fen.trim().split(/\s+/)
  if (parts.length !== 6) return null
  const [placement, turn, castling, enPassant, halfmove, fullmove] = parts
  if (
    placement === undefined ||
    turn === undefined ||
    castling === undefined ||
    enPassant === undefined ||
    halfmove === undefined ||
    fullmove === undefined
  ) {
    return null
  }
  if (turn !== 'w' && turn !== 'b') return null
  const halfmoveNumber = Number.parseInt(halfmove, 10)
  const fullmoveNumber = Number.parseInt(fullmove, 10)
  if (Number.isNaN(halfmoveNumber) || Number.isNaN(fullmoveNumber)) return null
  return {
    placement,
    turn,
    castling,
    enPassant,
    halfmove: halfmoveNumber,
    fullmove: fullmoveNumber,
  }
}

/** Trims, collapses whitespace, and completes a 4-field FEN with "0 1". */
export function normalizeFen(input: string): string {
  const parts = input
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0)
  if (parts.length === 4) return [...parts, '0', '1'].join(' ')
  return parts.join(' ')
}

/**
 * Validates a FEN and builds a chess.js instance from it.
 * Also rejects positions where the side that is NOT to move is in check.
 */
export function tryCreateChess(rawFen: string): ChessResult<Chess> {
  const fen = normalizeFen(rawFen)
  if (fen.length === 0) return fail('INVALID_FEN', 'FEN is empty.')

  const validation = validateFen(fen)
  if (!validation.ok) {
    return fail('INVALID_FEN', validation.error ?? 'Invalid FEN.')
  }

  let chess: Chess
  try {
    chess = new Chess(fen)
  } catch (error) {
    return fail('INVALID_FEN', errorMessage(error, 'Invalid FEN.'))
  }

  const sideToMove = chess.turn()
  const sideNotToMove: Color = sideToMove === 'w' ? 'b' : 'w'
  const [kingSquare] = chess.findPiece({ type: 'k', color: sideNotToMove })
  if (kingSquare !== undefined && chess.isAttacked(kingSquare, sideToMove)) {
    return fail('INVALID_FEN', 'Illegal position: the side that is not to move is in check.')
  }

  return ok(chess)
}

/** Number of legal moves in a position (0 for checkmate/stalemate or an invalid FEN). */
export function countLegalMoves(fen: string): number {
  const created = tryCreateChess(fen)
  return created.ok ? created.value.moves().length : 0
}

/** Material count from the piece placement: positive = White ahead. Not an engine evaluation. */
export function materialBalance(fen: string): number {
  const fields = parseFenFields(fen)
  if (fields === null) return 0
  let balance = 0
  for (const char of fields.placement) {
    const lower = char.toLowerCase()
    if (!isPieceSymbol(lower)) continue
    const value = PIECE_VALUES[lower]
    balance += char === lower ? -value : value
  }
  return balance
}

/**
 * Square of the king of `color`, read from the FEN piece placement.
 * Returns null for a malformed FEN or when that king is missing.
 */
export function findKingSquare(fen: string, color: Color): Square | null {
  const fields = parseFenFields(fen)
  if (fields === null) return null
  const target = color === 'w' ? 'K' : 'k'
  const ranks = fields.placement.split('/')
  if (ranks.length !== 8) return null
  for (const [rankIndex, rankText] of ranks.entries()) {
    let file = 0
    for (const char of rankText) {
      const empty = Number.parseInt(char, 10)
      if (!Number.isNaN(empty)) {
        file += empty
        continue
      }
      if (char === target) {
        const square = `${'abcdefgh'.charAt(file)}${8 - rankIndex}`
        return isSquare(square) ? square : null
      }
      file += 1
    }
  }
  return null
}

/** Captured pieces derived from the recorded moves up to `count` plies. */
export function computeCaptured(
  moves: readonly MoveRecord[],
  count: number,
  isComplete: boolean,
): CapturedPieces {
  const byWhite: PieceSymbol[] = []
  const byBlack: PieceSymbol[] = []
  for (const move of moves.slice(0, count)) {
    if (move.captured === undefined) continue
    if (move.color === 'w') byWhite.push(move.captured)
    else byBlack.push(move.captured)
  }
  return { byWhite: Object.freeze(byWhite), byBlack: Object.freeze(byBlack), isComplete }
}