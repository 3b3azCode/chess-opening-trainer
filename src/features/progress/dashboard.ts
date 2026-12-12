/**
 * My Progress dashboard model (Phase 7.3). Pure and tested: every figure comes from the saved
 * progress (cards, session summaries, lines) and the registered repertoires.
 */
import type { RepertoireService } from '@/openings/repertoire.service'
import type { ActivityTotals, DayActivity, MasterySummary, ProgressState } from '@/progress'
import {
  activityTotals,
  cardsOf,
  dailyActivity,
  dayKey,
  mistakeQueue,
  recallTrend,
  scopeMastery,
  smartQueue,
  validEntries,
} from '@/progress'

export const ACTIVITY_DAYS = 30
export const TREND_SESSIONS = 20

export interface VariationMastery {
  readonly id: string
  readonly depth: number
  readonly summary: MasterySummary
}

export interface OpeningMastery {
  readonly openingId: string
  readonly summary: MasterySummary
  readonly variations: readonly VariationMastery[]
  /** Valid Smart Practice positions waiting (relearn + overdue: due now). */
  readonly dueNow: number
  readonly weak: number
  readonly mistakes: number
  readonly linesCompleted: number
  readonly linesLearned: number
}

export type RecommendationKind = 'smart' | 'mistakes' | 'keep-streak' | 'weak-variation' | 'new-variation' | 'first-lesson'

export interface Recommendation {
  readonly kind: RecommendationKind
  readonly openingId: string
  readonly variationId?: string
  /** Positions concerned (queue size) or streak length. */
  readonly count?: number
  /** Variation mastery (0..1) for weak-variation. */
  readonly mastery?: number
}

export interface Dashboard {
  readonly hasActivity: boolean
  readonly totals: ActivityTotals
  readonly activeToday: boolean
  readonly daily: readonly DayActivity[]
  readonly trend: readonly { id: string; endedAt: number; recall: number }[]
  readonly openings: readonly OpeningMastery[]
  readonly recommendations: readonly Recommendation[]
}

/** Root variations in order, each followed by its descendants (depth-first). */
function variationOrder(repertoire: RepertoireService): { id: string; depth: number }[] {
  const out: { id: string; depth: number }[] = []
  const visit = (id: string, depth: number): void => {
    out.push({ id, depth })
    for (const child of repertoire.getChildren(id)) visit(child.id, depth + 1)
  }
  for (const root of repertoire.getRootVariations()) visit(root.id, 0)
  return out
}

export function openingMastery(repertoire: RepertoireService, progress: ProgressState, now: number): OpeningMastery {
  const openingId = repertoire.opening.id
  const own = cardsOf(progress.cards, openingId)
  const smart = validEntries(smartQueue(own, now), repertoire)
  const prefix = `${openingId}|`
  return {
    openingId,
    summary: scopeMastery(repertoire, { kind: 'all' }, progress.cards, now),
    variations: variationOrder(repertoire).map(({ id, depth }) => ({
      id,
      depth,
      summary: scopeMastery(repertoire, { kind: 'variation', variationId: id }, progress.cards, now),
    })),
    dueNow: smart.filter(({ entry }) => entry.reason !== 'weak').length,
    weak: smart.filter(({ entry }) => entry.reason === 'weak').length,
    mistakes: validEntries(mistakeQueue(own), repertoire).length,
    linesCompleted: Object.keys(progress.lines).filter((key) => key.startsWith(prefix)).length,
    linesLearned: Object.keys(progress.learned).filter((key) => key.startsWith(prefix)).length,
  }
}

/**
 * At most `limit` suggestions, in priority order:
 * nothing practised yet -> first lesson; due reviews -> Smart Practice; open mistakes -> Mistake
 * Review; a streak not yet extended today -> keep it; the weakest practised variation (mastery
 * under 45 %) -> practise it; the first root variation never practised -> learn it.
 */
export function recommend(openings: readonly OpeningMastery[], totals: ActivityTotals, activeToday: boolean, limit = 3): Recommendation[] {
  const out: Recommendation[] = []
  const first = openings[0]
  if (first === undefined) return out
  if (openings.every((opening) => opening.summary.seen === 0)) {
    return [{ kind: 'first-lesson', openingId: first.openingId }]
  }
  for (const opening of openings) {
    if (opening.dueNow > 0) out.push({ kind: 'smart', openingId: opening.openingId, count: opening.dueNow })
  }
  for (const opening of openings) {
    if (opening.mistakes > 0) out.push({ kind: 'mistakes', openingId: opening.openingId, count: opening.mistakes })
  }
  if (totals.currentStreak > 0 && !activeToday) {
    const target = openings.find((opening) => opening.dueNow + opening.weak > 0) ?? first
    out.push({ kind: 'keep-streak', openingId: target.openingId, count: totals.currentStreak })
  }
  for (const opening of openings) {
    const weakest = opening.variations
      .filter((variation) => variation.summary.seen > 0 && variation.summary.mastery < 0.45)
      .sort((a, b) => a.summary.mastery - b.summary.mastery || b.depth - a.depth)[0]
    if (weakest !== undefined) {
      out.push({ kind: 'weak-variation', openingId: opening.openingId, variationId: weakest.id, mastery: weakest.summary.mastery })
    }
    const unseen = opening.variations.find((variation) => variation.depth === 0 && variation.summary.seen === 0)
    if (unseen !== undefined) out.push({ kind: 'new-variation', openingId: opening.openingId, variationId: unseen.id })
  }
  return out.slice(0, limit)
}

export function computeDashboard(progress: ProgressState, repertoires: readonly RepertoireService[], now: number, activeTimes: readonly number[] = []): Dashboard {
  const totals = activityTotals(progress.sessions, now, activeTimes)
  const today = dayKey(now)
  const activeToday = [...progress.sessions.map((session) => session.endedAt), ...activeTimes].some((time) => dayKey(time) === today)
  const openings = repertoires.map((repertoire) => openingMastery(repertoire, progress, now))
  return {
    hasActivity: progress.sessions.length > 0 || Object.keys(progress.learned).length > 0,
    totals,
    activeToday,
    daily: dailyActivity(progress.sessions, ACTIVITY_DAYS, now),
    trend: recallTrend(progress.sessions, TREND_SESSIONS),
    openings,
    recommendations: recommend(openings, totals, activeToday),
  }
}
