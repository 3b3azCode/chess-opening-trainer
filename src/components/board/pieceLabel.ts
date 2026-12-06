import type { Color, PieceSymbol } from '@/chess'
import { en } from '@/i18n/messages.en'
import type { Messages } from '@/i18n/messages.en'
import type { PieceCode } from '@/themes'

/** Accessible name of a piece, e.g. "White knight" (or the given locale's wording). */
export function pieceLabel(code: PieceCode, m: Messages = en): string {
  const color = code.charAt(0) as Color
  const type = code.charAt(1).toLowerCase() as PieceSymbol
  return m.pieces.name(color, type)
}
