/**
 * Review queues built from the SRS cards. Pure.
 *
 * Smart Practice: what most needs practice now, in this order:
 *   1. relearn  - failed last time and due again (most recently failed first),
 *   2. overdue  - due reviews, most overdue relative to their interval first,
 *   3. weak     - not due yet but fragile (lapsed, low ease or a hard pass), weakest first.
 * Mistake Review: positions that had a wrong attempt, hint or reveal and are not yet solid
 *   (last outcome was not first-try, or they lapsed and their interval is still under a week),
 *   most recent mistake first.
 *
 * Cards are only offered when the CURRENT repertoire still has the position and at least one of
 * the variations it was trained in (opening data can change between versions).
 */
import type { RepertoireService } from '@/openings/repertoire.service'
import type { ReviewItem } from '@/training/training.types'
import type { PositionCard } from './progress.types'
import { DAY_MS, isDue } from './srs'

export type QueueReason = 'relearn' | 'overdue' | 'weak' | 'mistake'

export interface QueueEntry {
  readonly card: PositionCard
  readonly reason: QueueReason
}

const isWeak = (card: PositionCard): boolean => card.srs.lapses > 0 || card.srs.ease < 2.1 || card.srs.lastGrade === 3

function weakness(card: PositionCard): number {
  const reviews = Math.max(1, card.stats.reviews)
  const errorRate = (reviews - card.stats.firstTry) / reviews
  return errorRate * 2 + card.srs.lapses * 0.5 + (2.5 - card.srs.ease)
}

export function cardsOf(cards: Readonly<Record<string, PositionCard>>, openingId: string | null): PositionCard[] {
  return Object.values(cards).filter((card) => openingId === null || card.openingId === openingId)
}

export function smartQueue(cards: readonly PositionCard[], now: number, limit = Number.POSITIVE_INFINITY): QueueEntry[] {
  const relearn: PositionCard[] = []
  const overdue: PositionCard[] = []
  const weak: PositionCard[] = []
  for (const card of cards) {
    if (isDue(card.srs, now)) (card.srs.lastGrade < 3 ? relearn : overdue).push(card)
    else if (isWeak(card)) weak.push(card)
  }
  relearn.sort((a, b) => b.srs.lastReviewedAt - a.srs.lastReviewedAt)
  const overdueRatio = (card: PositionCard): number => (now - card.srs.dueAt) / (Math.max(1, card.srs.intervalDays) * DAY_MS)
  overdue.sort((a, b) => overdueRatio(b) - overdueRatio(a))
  weak.sort((a, b) => weakness(b) - weakness(a))
  return [
    ...relearn.map((card) => ({ card, reason: 'relearn' as const })),
    ...overdue.map((card) => ({ card, reason: 'overdue' as const })),
    ...weak.map((card) => ({ card, reason: 'weak' as const })),
  ].slice(0, limit)
}

export function mistakeQueue(cards: readonly PositionCard[], limit = Number.POSITIVE_INFINITY): QueueEntry[] {
  return cards
    .filter(
      (card) =>
        card.lastMistakeAt !== null && (card.lastOutcome !== 'first-try' || (card.srs.lapses > 0 && card.srs.intervalDays < 7)),
    )
    .sort((a, b) => (b.lastMistakeAt ?? 0) - (a.lastMistakeAt ?? 0))
    .slice(0, limit)
    .map((card) => ({ card, reason: 'mistake' as const }))
}

/** Review item for a card, or null when the current repertoire no longer supports it. */
export function reviewItemOf(card: PositionCard, repertoire: RepertoireService): ReviewItem | null {
  if (card.openingId !== repertoire.opening.id || repertoire.getNode(card.key) === null) return null
  const variationIds = card.variationIds.filter((id) => repertoire.getVariation(id) !== null)
  if (variationIds.length === 0) return null
  return { startFen: card.startFen, history: card.history, variationIds, expectedSan: card.expectedSan }
}

/** Keeps the valid cards of a queue (order preserved). */
export function validEntries(entries: readonly QueueEntry[], repertoire: RepertoireService): { entry: QueueEntry; item: ReviewItem }[] {
  return entries.flatMap((entry) => {
    const item = reviewItemOf(entry.card, repertoire)
    return item === null ? [] : [{ entry, item }]
  })
}
