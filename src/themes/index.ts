/**
 * Theme registry. The ONLY place that knows where piece assets live:
 * board, captured pieces, promotion dialog and any future preview must
 * resolve piece images through pieceAssetUrl().
 *
 * The user's choice lives in src/stores/board-prefs.store.ts and reaches
 * components through useActiveBoardTheme / useActivePieceTheme.
 */
import type { Color, PieceSymbol } from '@/chess'
import { blueBoardTheme } from './boards/blue'
import { brownBoardTheme } from './boards/brown'
import { grayBoardTheme } from './boards/gray'
import { greenBoardTheme } from './boards/green'
import { cburnettPieceTheme } from './pieces/cburnett'
import { modernPieceTheme } from './pieces/modern'
import { mpchessPieceTheme } from './pieces/mpchess'
import { rhosgfxPieceTheme } from './pieces/rhosgfx'
import type {
  BoardTheme,
  BoardThemeId,
  PieceCode,
  PieceTheme,
  PieceThemeId,
  PieceTypeCode,
} from './theme.types'

export const PIECE_THEMES: Readonly<Record<PieceThemeId, PieceTheme>> = {
  cburnett: cburnettPieceTheme,
  modern: modernPieceTheme,
  mpchess: mpchessPieceTheme,
  rhosgfx: rhosgfxPieceTheme,
}

export const BOARD_THEMES: Readonly<Record<BoardThemeId, BoardTheme>> = {
  green: greenBoardTheme,
  brown: brownBoardTheme,
  blue: blueBoardTheme,
  gray: grayBoardTheme,
}

export const DEFAULT_PIECE_THEME_ID: PieceThemeId = 'cburnett'
export const DEFAULT_BOARD_THEME_ID: BoardThemeId = 'green'

export const PIECE_CODES: readonly PieceCode[] = [
  'wK', 'wQ', 'wR', 'wB', 'wN', 'wP',
  'bK', 'bQ', 'bR', 'bB', 'bN', 'bP',
]

export function getPieceTheme(id: PieceThemeId = DEFAULT_PIECE_THEME_ID): PieceTheme {
  return PIECE_THEMES[id]
}

export function getBoardTheme(id: BoardThemeId = DEFAULT_BOARD_THEME_ID): BoardTheme {
  return BOARD_THEMES[id]
}

export function isPieceThemeId(value: unknown): value is PieceThemeId {
  return typeof value === 'string' && Object.keys(PIECE_THEMES).includes(value)
}

export function isBoardThemeId(value: unknown): value is BoardThemeId {
  return typeof value === 'string' && Object.keys(BOARD_THEMES).includes(value)
}

export function pieceCode(color: Color, type: PieceSymbol): PieceCode {
  return `${color}${type.toUpperCase() as PieceTypeCode}`
}

export function isPieceCode(value: string): value is PieceCode {
  return (PIECE_CODES as readonly string[]).includes(value)
}

/** Public URL of a piece image, respecting Vite's base path. */
export function pieceAssetUrl(theme: PieceTheme, code: PieceCode): string {
  return `${import.meta.env.BASE_URL}${theme.assetBasePath}/${theme.pieces[code]}`
}

export { ANNOTATION_COLORS, DEFAULT_ANNOTATION_STYLE, mergeAnnotationStyle, parseAnnotationStyle, serializeAnnotationStyle } from './annotation-style'
export type { AnnotationStyle } from './annotation-style'
export { fillColor, HIGHLIGHT_PRECEDENCE, resolveSquareHighlights } from './highlight'
export type { HighlightFill, HighlightInput, LegalMarker, SquareHighlight } from './highlight'
export type {
  AssetLicense,
  BoardTheme,
  BoardThemeId,
  PieceCode,
  PieceTheme,
  PieceThemeId,
} from './theme.types'
