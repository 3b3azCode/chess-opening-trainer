import type { ReviewedMove, ReviewResult } from '@/review/review.types'
import { evalToCp } from './reviewView'

/** Which classifications count as turning points, and how strongly (higher wins a tie on size). */
const PRIORITY: Partial<Record<ReviewedMove['category'], number>> = { brilliant: 5, blunder: 4, miss: 3, mistake: 2, great: 1 }

/** Size of the evaluation change a move caused, in centipawns (mate scores count as large). */
function swing(move: ReviewedMove): number {
  if (move.cpLoss !== null && move.cpLoss > 0) return move.cpLoss
  const before = evalToCp(move.evalBefore)
  const after = evalToCp(move.evalAfter)
  if (before === null || after === null) return 0
  // Cap so a mate score does not swamp every other moment.
  return Math.min(1000, Math.abs(after - before))
}

/** Up to four turning points of the game, picked only from real classifications. */
export function pickKeyMoments(result: ReviewResult, limit = 4): ReviewedMove[] {
  return result.moves
    .filter((move) => PRIORITY[move.category] !== undefined)
    .sort((a, b) => (PRIORITY[b.category] ?? 0) - (PRIORITY[a.category] ?? 0) || swing(b) - swing(a))
    .slice(0, limit)
    .sort((a, b) => a.ply - b.ply)
}
