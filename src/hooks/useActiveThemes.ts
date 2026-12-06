import { getBoardTheme, getPieceTheme } from '@/themes'
import type { BoardTheme, PieceTheme } from '@/themes'

/**
 * Active themes for every board-related component (board, captured pieces,
 * promotion dialog, future previews). Phase 8 replaces the defaults with the
 * persisted user choice here, in one place.
 */
export function useActivePieceTheme(): PieceTheme {
  return getPieceTheme()
}

export function useActiveBoardTheme(): BoardTheme {
  return getBoardTheme()
}
