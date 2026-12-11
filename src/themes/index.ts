/**
 * Theme registry. The ONLY place that knows where piece assets live:
 * board, captured pieces, promotion dialog and any future preview must
 * resolve piece images through pieceAssetUrl().
 *
 * Theme selection UI and persistence are Phase 8. Until then the active
 * themes are the defaults below.
 */
import type { Color, PieceSymbol } from '@/chess'
import { greenBoardTheme } from './boards/green'
import { cburnettPieceTheme } from './pieces/cburnett'
import { modernPieceTheme } from './pieces/modern'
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
}

export const BOARD_THEMES: Readonly<Record<BoardThemeId, BoardTheme>> = {
  green: greenBoardTheme,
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

export { ANNOTATION_COLORS, DEFAULT_ANNOTATION_STYLE, mergeAnnotationStyle } from './annotation-style'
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
