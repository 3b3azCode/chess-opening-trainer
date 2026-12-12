import { useBoardPrefs } from '@/stores/board-prefs.store'
import { getBoardTheme, getPieceTheme } from '@/themes'
import type { BoardTheme, PieceTheme } from '@/themes'

/**
 * The user's themes for every board-related component (board, captured pieces,
 * promotion dialog, previews). The choice is made in Settings.
 */
export function useActivePieceTheme(): PieceTheme {
  return getPieceTheme(useBoardPrefs((prefs) => prefs.pieceTheme))
}

export function useActiveBoardTheme(): BoardTheme {
  return getBoardTheme(useBoardPrefs((prefs) => prefs.boardTheme))
}
