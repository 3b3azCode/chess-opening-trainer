import type { Messages } from '@/i18n'
import type { MoverScore } from '@/training/move-classification.types'

/** Mover-perspective score as text: "+0.35", "Mate in 3", "Mated in 2". */
export function formatMoverScore(score: MoverScore, m: Messages): string {
  if (score.kind === 'mate') {
    return score.moves >= 0 ? m.training.details.mateFor(score.moves) : m.training.details.matedIn(-score.moves)
  }
  const pawns = score.cp / 100
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`
}
