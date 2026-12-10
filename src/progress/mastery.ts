/**
 * Mastery of openings, variations and lines, derived from the repertoire (which positions the
 * trainee must know) and the SRS cards (how well each one is remembered). Pure.
 *
 * The positions of a scope are the trainee's decision positions in its teachable lines
 * (descendant variations included; see scopeDecisionKeys for variation scopes). Mastery = average card strength over ALL those positions,
 * so unseen positions count as 0 and the figure only rises through real reviews.
 */
import type { Color } from '@/chess'
import type { LineRecord } from '@/openings/opening.types'
import type { OpeningPositionKey } from '@/openings/position-key'
import type { RepertoireService } from '@/openings/repertoire.service'
import { teachableLines } from '@/training/training.config'
import type { ScopeSelection } from '@/training/training.types'
import type { PositionCard } from './progress.types'
import { cardId, lineKey } from './progress.types'
import type { MasteryLevel } from './srs'
import { isDue, masteryLevel, strength } from './srs'

export interface MasterySummary {
  /** Trainee decision positions in the scope. */
  readonly total: number
  /** Positions reviewed at least once. */
  readonly seen: number
  readonly learning: number
  readonly reviewing: number
  readonly mastered: number
  /** Seen positions whose review is due now. */
  readonly due: number
  /** Average strength over all positions, 0..1. */
  readonly mastery: number
}

export function lineDecisionKeys(line: LineRecord, side: Color): OpeningPositionKey[] {
  return line.plies.filter((ply) => ply.color === side && ply.role !== 'mistake').map((ply) => ply.fromKey)
}

/** Variation ids of a scope with all their descendants. */
function scopeVariationsWithDescendants(repertoire: RepertoireService, scope: ScopeSelection): Set<string> {
  const roots =
    scope.kind === 'variation'
      ? [scope.variationId]
      : scope.kind === 'variations'
        ? scope.variationIds
        : scope.kind === 'category'
          ? repertoire.getVariationsByCategory(scope.categoryId).map((variation) => variation.id)
          : repertoire.getRootVariations().map((variation) => variation.id)
  const ids = new Set<string>()
  const visit = (id: string): void => {
    if (ids.has(id) || repertoire.getVariation(id) === null) return
    ids.add(id)
    for (const child of repertoire.getChildren(id)) visit(child.id)
  }
  roots.forEach(visit)
  return ids
}

/**
 * Decision positions of a scope. For the whole opening: every position. For a variation, category
 * or selection: only decisions whose answer leads into the variation's own positions (or a
 * descendant's), so the moves shared by every line (1.e4, 2.Nf3, 3.Bc4) do not make every
 * variation look practised.
 */
export function scopeDecisionKeys(repertoire: RepertoireService, scope: ScopeSelection, side: Color): Set<OpeningPositionKey> {
  const lines = teachableLines(repertoire, scope, side)
  const keys = new Set<OpeningPositionKey>()
  if (scope.kind === 'all') {
    for (const line of lines) for (const key of lineDecisionKeys(line, side)) keys.add(key)
    return keys
  }
  // A decision belongs to the scope when its answer leads into one of the scope's own positions
  // (so the move that defines a variation, e.g. 4.d3 in the Pianissimo, counts for it).
  const specific = new Set<OpeningPositionKey>()
  for (const id of scopeVariationsWithDescendants(repertoire, scope)) {
    for (const key of repertoire.getVariation(id)?.specificKeys ?? []) specific.add(key)
  }
  for (const line of lines) {
    for (const ply of line.plies) {
      if (ply.color === side && ply.role !== 'mistake' && specific.has(ply.toKey)) keys.add(ply.fromKey)
    }
  }
  return keys
}

export function summarizeKeys(
  openingId: string,
  keys: Iterable<OpeningPositionKey>,
  cards: Readonly<Record<string, PositionCard>>,
  now: number,
): MasterySummary {
  let total = 0
  let seen = 0
  let learning = 0
  let reviewing = 0
  let mastered = 0
  let due = 0
  let sum = 0
  for (const key of keys) {
    total += 1
    const card = cards[cardId(openingId, key)]
    if (card === undefined) continue
    seen += 1
    sum += strength(card.srs)
    if (isDue(card.srs, now)) due += 1
    const level = masteryLevel(card.srs)
    if (level === 'learning') learning += 1
    else if (level === 'reviewing') reviewing += 1
    else if (level === 'mastered') mastered += 1
  }
  return { total, seen, learning, reviewing, mastered, due, mastery: total === 0 ? 0 : sum / total }
}

export function scopeMastery(
  repertoire: RepertoireService,
  scope: ScopeSelection,
  cards: Readonly<Record<string, PositionCard>>,
  now: number,
): MasterySummary {
  const side = repertoire.opening.trainingSide
  return summarizeKeys(repertoire.opening.id, scopeDecisionKeys(repertoire, scope, side), cards, now)
}

/** Overall level of a scope, from its summary (for badges and labels). */
export function summaryLevel(summary: MasterySummary): MasteryLevel {
  if (summary.seen === 0) return 'new'
  if (summary.total > 0 && summary.mastered === summary.total) return 'mastered'
  if (summary.mastery >= 0.45) return 'reviewing'
  return 'learning'
}

export type LineStatus = 'new' | 'learning' | 'due' | 'reviewing' | 'mastered'

export interface LineProgressView {
  readonly lineId: string
  readonly status: LineStatus
  readonly summary: MasterySummary
  readonly completions: number
  readonly learned: boolean
}

/**
 * Line status: `due` ("forgotten") when any of its seen positions is due or was failed last time;
 * otherwise from its summary level.
 */
export function lineProgress(
  repertoire: RepertoireService,
  line: LineRecord,
  cards: Readonly<Record<string, PositionCard>>,
  lines: Readonly<Record<string, { completions: number }>>,
  learned: Readonly<Record<string, number>>,
  now: number,
): LineProgressView {
  const openingId = repertoire.opening.id
  const keys = lineDecisionKeys(line, repertoire.opening.trainingSide)
  const summary = summarizeKeys(openingId, new Set(keys), cards, now)
  const failed = keys.some((key) => {
    const card = cards[cardId(openingId, key)]
    return card !== undefined && card.srs.lastGrade < 3
  })
  const level = summaryLevel(summary)
  const status: LineStatus = summary.seen > 0 && (summary.due > 0 || failed) ? 'due' : level
  const key = lineKey(openingId, line.id)
  return { lineId: line.id, status, summary, completions: lines[key]?.completions ?? 0, learned: learned[key] !== undefined }
}
