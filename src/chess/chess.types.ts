/**
 * Shared types for the chess domain layer.
 *
 * This file also holds the tiny ChessResult helpers (ok / fail / errorMessage).
 * Nothing inside src/chess may import React, Zustand, DOM APIs or UI code.
 */
import type { Color, PieceSymbol, Square } from 'chess.js'

export type { Color, PieceSymbol, Square }

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

export interface MoveInput {
  readonly from: Square
  readonly to: Square
  readonly promotion?: PromotionPiece
}

export type GameStatus = 'ongoing' | 'check' | 'checkmate' | 'stalemate' | 'draw'

export type DrawReason = 'insufficient-material' | 'threefold-repetition' | 'fifty-move-rule'

/** Status of one position (derived from the game model, never typed by hand). */
export interface PositionStatus {
  readonly status: GameStatus
  readonly isCheck: boolean
  readonly isGameOver: boolean
  /** Only set when status is "checkmate". */
  readonly winner?: Color
  /** Only set when status is "draw" (stalemate has its own status). */
  readonly drawReason?: DrawReason
}

/** One move of the live timeline. Immutable. */
export interface MoveRecord {
  readonly san: string
  readonly uci: string
  readonly from: Square
  readonly to: Square
  readonly color: Color
  readonly piece: PieceSymbol
  /** Captured piece type (also set for en passant). */
  readonly captured?: PieceSymbol
  readonly promotion?: PromotionPiece
  readonly isEnPassant: boolean
  readonly isCastle: boolean
  readonly fenBefore: string
  readonly fenAfter: string
  /** Full-move number of the position BEFORE this move (follows the start FEN). */
  readonly moveNumber: number
  /** Status of the position AFTER this move. */
  readonly statusAfter: PositionStatus
}

/** A legal move in some position, as returned by ChessService.getLegalMoves. */
export interface LegalMove {
  readonly from: Square
  readonly to: Square
  readonly san: string
  readonly uci: string
  readonly piece: PieceSymbol
  readonly promotion?: PromotionPiece
  readonly captured?: PieceSymbol
  readonly isEnPassant: boolean
  readonly isCastle: boolean
}

export interface CapturedPieces {
  /** Pieces White has captured (i.e. Black pieces that were lost). */
  readonly byWhite: readonly PieceSymbol[]
  /** Pieces Black has captured (i.e. White pieces that were lost). */
  readonly byBlack: readonly PieceSymbol[]
  /**
   * false when the session started from a custom FEN: pieces that are
   * missing from that starting position are unknown, not "captured".
   */
  readonly isComplete: boolean
}

/**
 * Immutable view of the whole game, consumed by UI / store / future services.
 *
 * Timeline vs cursor:
 * - `moves` is the LIVE timeline (all moves currently on the board's history).
 * - `cursor` = number of plies applied in the DISPLAYED position (0..moves.length).
 * - `isLive` is true when cursor === moves.length.
 */
export interface GameSnapshot {
  readonly startFen: string
  readonly isStandardStart: boolean
  /** FEN of the displayed position (at cursor). */
  readonly fen: string
  readonly turn: Color
  readonly moves: readonly MoveRecord[]
  readonly cursor: number
  readonly isLive: boolean
  /** The move that led to the displayed position, or null at the start. */
  readonly lastMove: MoveRecord | null
  /** Status of the displayed position. */
  readonly status: PositionStatus
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly captured: CapturedPieces
  /** Material count of the displayed position (positive = White ahead). Not an engine score. */
  readonly materialBalance: number
  readonly headers: Readonly<Record<string, string>>
  /** Node ids of the ACTIVE LINE, parallel to `moves`. */
  readonly nodeIds: readonly string[]
  /** Node id of the displayed position ('root' at the start position). */
  readonly nodeId: string
  /** 'main' while the displayed position is reached by main-line moves only. */
  readonly lineKind: 'main' | 'variation'
  readonly hasVariations: boolean
  /** Changes whenever the move tree changes (cache key for tree views). */
  readonly treeVersion: number
}

export interface TreeNodeView {
  readonly id: string
  readonly parentId: string | null
  /** null for the root. */
  readonly record: MoveRecord | null
  /** Child ids; the first one is the main continuation. */
  readonly children: readonly string[]
  /** Plies from the start position. */
  readonly ply: number
  readonly onMainLine: boolean
}

export interface MoveTreeView {
  readonly rootId: string
  readonly nodes: ReadonlyMap<string, TreeNodeView>
  readonly version: number
}

export type ChessErrorCode =
  | 'INVALID_FEN'
  | 'INVALID_PGN'
  | 'INVALID_NOTATION'
  | 'INVALID_INDEX'
  | 'ILLEGAL_MOVE'
  | 'WRONG_TURN'
  | 'PROMOTION_REQUIRED'
  | 'GAME_OVER'
  | 'NOT_LIVE'
  | 'NOTHING_TO_UNDO'
  | 'NOTHING_TO_REDO'

export interface ChessError {
  readonly code: ChessErrorCode
  readonly message: string
}

export type ChessResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: ChessError }

export function ok<T>(value: T): ChessResult<T> {
  return { ok: true, value }
}

export function fail(code: ChessErrorCode, message: string): ChessResult<never> {
  return { ok: false, error: { code, message } }
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.length > 0 ? error.message : fallback
}