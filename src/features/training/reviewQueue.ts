/**
 * Smart Practice and Mistake Review sessions (Phase 7): review sessions whose positions come from
 * long-term progress instead of the session just played. Pure and tested.
 *
 * The queue is taken from the cards of the selected opening, optionally narrowed to the decision
 * positions of the selected scope, validated against the current repertoire, then capped.
 */
import type { Messages } from '@/i18n'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { PositionCard, QueueReason } from '@/progress'
import { cardsOf, mistakeQueue, scopeDecisionKeys, smartQueue, validEntries } from '@/progress'
import { defaultConfig } from '@/training/training.config'
import type { ReviewItem, ReviewSource, ScopeSelection, TrainingConfig, TrainingMode } from '@/training/training.types'

export type QueueKind = 'smart' | 'mistakes'
export const QUEUE_KINDS: readonly QueueKind[] = ['smart', 'mistakes']
/** Positions per queue session (a short, focused review). */
export const QUEUE_SESSION_SIZE = 10

export interface QueuePlan {
  readonly kind: QueueKind
  /** Items of the next session (at most QUEUE_SESSION_SIZE). */
  readonly items: readonly ReviewItem[]
  /** All valid positions waiting in this queue. */
  readonly available: number
  readonly reasons: Readonly<Record<QueueReason, number>>
  /** Smart queue only: when the next card becomes due if nothing is due now (null otherwise). */
  readonly nextDueAt: number | null
}

export function isQueueKind(value: string | null): value is QueueKind {
  return value === 'smart' || value === 'mistakes'
}

function scopedCards(repertoire: RepertoireService, scope: ScopeSelection, cards: Readonly<Record<string, PositionCard>>): PositionCard[] {
  const all = cardsOf(cards, repertoire.opening.id)
  if (scope.kind === 'all') return all
  const keys = scopeDecisionKeys(repertoire, scope, repertoire.opening.trainingSide)
  return all.filter((card) => keys.has(card.key))
}

export function planQueue(
  kind: QueueKind,
  repertoire: RepertoireService,
  scope: ScopeSelection,
  cards: Readonly<Record<string, PositionCard>>,
  now: number,
  size = QUEUE_SESSION_SIZE,
): QueuePlan {
  const pool = scopedCards(repertoire, scope, cards)
  const entries = validEntries(kind === 'smart' ? smartQueue(pool, now) : mistakeQueue(pool), repertoire)
  const reasons: Record<QueueReason, number> = { relearn: 0, overdue: 0, weak: 0, mistake: 0 }
  for (const { entry } of entries) reasons[entry.reason] += 1
  let nextDueAt: number | null = null
  if (kind === 'smart' && reasons.relearn + reasons.overdue === 0) {
    for (const card of pool) if (nextDueAt === null || card.srs.dueAt < nextDueAt) nextDueAt = card.srs.dueAt
  }
  return {
    kind,
    items: entries.slice(0, size).map(({ item }) => item),
    available: entries.length,
    reasons,
    nextDueAt,
  }
}

/** Review-mode configuration for a queue session (hints allowed: a hint is graded as a miss). */
export function queueConfig(base: TrainingConfig, kind: QueueKind, items: readonly ReviewItem[]): TrainingConfig {
  return {
    ...defaultConfig(base.openingId, 'review', base.side),
    scope: base.scope,
    hintsEnabled: true,
    engineFeedback: base.engineFeedback,
    showBadges: base.showBadges,
    opponentDelayMs: base.opponentDelayMs,
    reviewItems: items,
    reviewSource: kind,
  }
}

/** Display name of a session mode; queue reviews are named after their queue. */
export function modeLabel(m: Messages, mode: TrainingMode, source?: ReviewSource): string {
  if (mode === 'review' && source === 'smart') return m.training.queue.smart
  return m.training.modes[mode]
}
