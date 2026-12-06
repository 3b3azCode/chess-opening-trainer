import type { PieceCode } from '@/themes'

const COLOR_NAMES = { w: 'White', b: 'Black' } as const
const TYPE_NAMES = {
  K: 'king',
  Q: 'queen',
  R: 'rook',
  B: 'bishop',
  N: 'knight',
  P: 'pawn',
} as const

/** Accessible name of a piece, e.g. "White knight". */
export function pieceLabel(code: PieceCode): string {
  const color = code.charAt(0) as keyof typeof COLOR_NAMES
  const type = code.charAt(1) as keyof typeof TYPE_NAMES
  return `${COLOR_NAMES[color]} ${TYPE_NAMES[type]}`
}
