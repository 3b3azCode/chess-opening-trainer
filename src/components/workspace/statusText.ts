import type { GameSnapshot } from '@/chess'
import { en } from '@/i18n/messages.en'
import type { Messages } from '@/i18n/messages.en'

/** Status line of the displayed position. Derived from the snapshot only. */
export function statusText(snapshot: GameSnapshot, m: Messages = en): string {
  const { status, turn } = snapshot
  switch (status.status) {
    case 'checkmate':
      return m.status.checkmate(status.winner ?? (turn === 'w' ? 'b' : 'w'))
    case 'stalemate':
      return m.status.stalemate
    case 'draw':
      switch (status.drawReason) {
        case 'insufficient-material':
          return m.status.drawInsufficient
        case 'threefold-repetition':
          return m.status.drawThreefold
        case 'fifty-move-rule':
          return m.status.drawFifty
        default:
          return m.status.draw
      }
    case 'check':
      return m.status.inCheck(turn)
    case 'ongoing':
      return m.status.toMove(turn)
  }
}
