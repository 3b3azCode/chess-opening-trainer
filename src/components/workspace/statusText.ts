import type { GameSnapshot } from '@/chess'

const SIDE = { w: 'White', b: 'Black' } as const

const DRAW_TEXT = {
  'insufficient-material': 'Draw by insufficient material',
  'threefold-repetition': 'Draw by threefold repetition',
  'fifty-move-rule': 'Draw by the fifty-move rule',
} as const

/** Status line of the displayed position. Derived from the snapshot only. */
export function statusText(snapshot: GameSnapshot): string {
  const { status, turn } = snapshot
  switch (status.status) {
    case 'checkmate':
      return `Checkmate. ${SIDE[status.winner ?? (turn === 'w' ? 'b' : 'w')]} wins`
    case 'stalemate':
      return 'Stalemate. Draw'
    case 'draw':
      return status.drawReason !== undefined ? DRAW_TEXT[status.drawReason] : 'Draw'
    case 'check':
      return `${SIDE[turn]} to move, in check`
    case 'ongoing':
      return `${SIDE[turn]} to move`
  }
}
