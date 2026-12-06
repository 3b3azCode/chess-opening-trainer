import { Chess } from 'chess.js'
import { errorMessage, fail, ok } from './chess.types'
import type { ChessResult, MoveInput, PieceSymbol, PromotionPiece, Square } from './chess.types'
import { isPromotionPiece, isSquare, tryCreateChess } from './position.utils'

const UCI_PATTERN = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/

/** Builds a UCI move string such as "e2e4" or "e7e8q". */
export function toUci(from: Square, to: Square, promotion?: PromotionPiece): string {
  return `${from}${to}${promotion ?? ''}`
}

/** Parses UCI text ("e2e4", "e7e8q") into a typed move. Does not check legality. */
export function parseUci(uci: string): ChessResult<MoveInput> {
  const match = UCI_PATTERN.exec(uci.trim().toLowerCase())
  if (match === null) {
    return fail('INVALID_NOTATION', `"${uci}" is not valid UCI notation.`)
  }
  const [, from, to, promotion] = match
  if (from === undefined || to === undefined || !isSquare(from) || !isSquare(to)) {
    return fail('INVALID_NOTATION', `"${uci}" is not valid UCI notation.`)
  }
  if (promotion === undefined) return ok({ from, to })
  if (!isPromotionPiece(promotion)) {
    return fail('INVALID_NOTATION', `"${uci}" has an invalid promotion piece.`)
  }
  return ok({ from, to, promotion })
}

/** Converts a SAN move to UCI in the context of the given position. */
export function sanToUci(fen: string, san: string): ChessResult<string> {
  const created = tryCreateChess(fen)
  if (!created.ok) return created
  try {
    const move = created.value.move(san.trim())
    const promotion = isPromotionPiece(move.promotion) ? move.promotion : undefined
    return ok(toUci(move.from, move.to, promotion))
  } catch (error) {
    return fail(
      'INVALID_NOTATION',
      `"${san}" is not a legal move in this position (${errorMessage(error, 'unknown error')}).`,
    )
  }
}

/** Result of converting a UCI move sequence (e.g. an engine principal variation) to SAN. */
export interface UciLineConversion {
  /** SAN of the leading legal moves, in order. */
  readonly san: readonly string[]
  /** UCI of the same leading legal moves. */
  readonly uci: readonly string[]
  /** false when a move was malformed or illegal; conversion stops at that move. */
  readonly complete: boolean
}

/**
 * Applies UCI moves one after another from `fen` on a temporary chess.js instance and
 * returns their SAN. Never touches any shared game state. Stops at the first malformed or
 * illegal move, so the returned moves are always a legal sequence from `fen`.
 */
export function uciLineToSan(fen: string, moves: readonly string[]): UciLineConversion {
  const created = tryCreateChess(fen)
  if (!created.ok) return { san: [], uci: [], complete: moves.length === 0 }
  const chess: Chess = created.value
  const san: string[] = []
  const uci: string[] = []
  for (const text of moves) {
    const parsed = parseUci(text)
    if (!parsed.ok) return { san, uci, complete: false }
    const { from, to, promotion } = parsed.value
    try {
      const move = chess.move(promotion === undefined ? { from, to } : { from, to, promotion })
      san.push(move.san)
      uci.push(text)
    } catch {
      return { san, uci, complete: false }
    }
  }
  return { san, uci, complete: true }
}

/** Converts a UCI move to SAN in the context of the given position. */
export function uciToSan(fen: string, uci: string): ChessResult<string> {
  const parsed = parseUci(uci)
  if (!parsed.ok) return parsed
  const created = tryCreateChess(fen)
  if (!created.ok) return created
  const chess: Chess = created.value
  try {
    const { from, to, promotion } = parsed.value
    const move = chess.move(promotion === undefined ? { from, to } : { from, to, promotion })
    return ok(move.san)
  } catch {
    return fail('INVALID_NOTATION', `"${uci}" is not a legal move in this position.`)
  }
}
export interface MovePreview {
  readonly san: string
  readonly uci: string
  readonly fenAfter: string
  readonly piece: PieceSymbol
  readonly isCapture: boolean
  readonly isCastle: boolean
  readonly givesCheck: boolean
  readonly isCheckmate: boolean
}

/**
 * Plays one move on a TEMPORARY board and describes it, without touching any timeline.
 * Used to inspect a candidate (training attempts, hints) before deciding to commit it.
 */
export function previewMove(fen: string, move: MoveInput): ChessResult<MovePreview> {
  const created = tryCreateChess(fen)
  if (!created.ok) return created
  try {
    const played = created.value.move({ from: move.from, to: move.to, promotion: move.promotion })
    return ok({
      san: played.san,
      uci: toUci(played.from, played.to, isPromotionPiece(played.promotion) ? played.promotion : undefined),
      fenAfter: played.after,
      piece: played.piece,
      isCapture: played.captured !== undefined,
      isCastle: played.isKingsideCastle() || played.isQueensideCastle(),
      givesCheck: created.value.inCheck(),
      isCheckmate: created.value.isCheckmate(),
    })
  } catch (error) {
    return fail('ILLEGAL_MOVE', errorMessage(error, `Illegal move: ${move.from}${move.to}`))
  }
}
