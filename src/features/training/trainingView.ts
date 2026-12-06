/**
 * Pure view helpers for the training UI: which badge each move gets, which badge the board
 * shows, and which classification the feedback panel describes. No React, so they are tested
 * directly.
 *
 * Board badge policy:
 *   1. A rejected attempt that is still on screen (it never enters the timeline) shows its badge
 *      on its destination square, with a dashed outline marking it as an attempt.
 *   2. Otherwise the move that produced the DISPLAYED position (history cursor) shows its badge,
 *      so navigating back and forth keeps badge and position in step.
 *   The badge kind itself comes from `primaryBadge` (move-classification.service.ts).
 */
import type { Square } from '@/chess'
import type { MoveBadge } from '@/components/workspace/MoveHistory'
import type { Messages } from '@/i18n'
import { primaryBadge } from '@/training/move-classification.service'
import type { BadgeKind, ClassifiedMove } from '@/training/move-classification.types'
import type { TrainingState } from '@/training/training.types'

export interface BoardBadge {
  readonly square: Square
  readonly kind: BadgeKind
  readonly label: string
  readonly attempt: boolean
}

export function badgeOf(move: ClassifiedMove): BadgeKind {
  return primaryBadge({ repertoire: move.repertoire, engine: move.engine })
}

/** History badges by timeline index (ply - 1). */
export function historyBadges(state: TrainingState, m: Messages): (MoveBadge | null)[] {
  if (!state.config.showBadges) return []
  return state.moves.map((move) => {
    if (move === null) return null
    const kind = badgeOf(move)
    return { kind, label: m.training.badges[kind] }
  })
}

/** The classification the feedback panel describes: the open rejected attempt, else the displayed move. */
export function focusedClassification(state: TrainingState, cursor: number): ClassifiedMove | null {
  if (state.rejected !== null) return state.attemptClassifications[state.rejected.attemptId] ?? null
  return cursor > 0 ? (state.moves[cursor - 1] ?? null) : null
}

export function boardBadge(state: TrainingState, cursor: number, m: Messages): BoardBadge | null {
  if (!state.config.showBadges) return null
  const focused = focusedClassification(state, cursor)
  if (focused === null) return null
  const kind = badgeOf(focused)
  const attempt = !focused.committed
  const label = attempt ? m.training.rejectedBadge(m.training.badges[kind]) : m.training.badges[kind]
  return { square: focused.to, kind, label, attempt }
}

/**
 * True when the engine's best move must stay hidden: the move belongs to the position the user
 * still has to solve (a rejected attempt, or any move from the current decision position before
 * it is answered). Showing it would leak the answer.
 */
export function hidesBestMove(state: TrainingState, move: ClassifiedMove): boolean {
  if (state.config.mode === 'learn') return false
  const decision = state.decision
  if (decision === null) return false
  const open = state.phase === 'awaiting-move' || state.phase === 'feedback' || state.phase === 'paused'
  return open && !move.committed && move.positionKey === decision.key
}
