import type { ImportedGame } from '@/games/game.types'
import type { Messages } from '@/i18n'

/** "Result: 1-0 (Resignation)" using only what the game data says. */
export function gameResultLabel(game: ImportedGame, m: Messages): string {
  return m.review.summary.resultLine(game.result, game.termination)
}
