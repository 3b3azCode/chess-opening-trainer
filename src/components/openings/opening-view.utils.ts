import type { GameSnapshot } from '@/chess'
import type { LineRecord, VariationRecord } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'

/** Picks the line to show: the requested one if it belongs to the variation tree, else its main line. */
export function resolveLine(repertoire: RepertoireService, variationId: string, lineId: string | null): LineRecord | null {
  const lines = repertoire.getLines(variationId, { includeDescendants: true })
  if (lineId !== null) {
    const requested = lines.find((line) => line.id === lineId)
    if (requested !== undefined) return requested
  }
  return (
    repertoire.getPrincipalLine(variationId) ??
    lines.find((line) => line.kind === 'principal') ??
    lines[0] ??
    null
  )
}

/** The displayed history (start position up to the cursor) as recognition input. */
export function recognitionInputOf(snapshot: GameSnapshot): { fens: string[]; moves: string[] } {
  const shown = snapshot.moves.slice(0, snapshot.cursor)
  return { fens: [snapshot.startFen, ...shown.map((move) => move.fenAfter)], moves: shown.map((move) => move.uci) }
}

/** The moves that define a variation, counted from the opening root ("3...Bc5 4.c3 Nf6 5.d3"). */
export function definingMoves(repertoire: RepertoireService, variationId: string): string {
  const variation = repertoire.getVariation(variationId)
  // A line that enters through the canonical start (alternative starts use other move orders).
  const line = repertoire
    .getLines(variationId, { includeDescendants: true })
    .find((candidate) => candidate.plies[variation?.startPly ? variation.startPly - 1 : 0]?.toKey === variation?.startKey || variation?.startPly === 0)
  if (variation === null || line === undefined) return ''
  const rootPly = repertoire.getRootNode().ply
  const from = variation.startPly <= rootPly ? 0 : rootPly
  const plies = line.plies.slice(from, Math.max(variation.startPly, rootPly))
  return plies
    .map((ply, index) => (ply.color === 'w' || index === 0 ? ply.label : ply.san))
    .join(' ')
}

/** DOM id of a variation's card on the opening page (the variation map scrolls to it). */
export const variationCardId = (variationId: string): string => `var-card-${variationId}`

/**
 * Cards shown before anything is opened. "All": the top-level variations. A category: its variations
 * whose ancestors are not in that category (the others appear when their parent card is opened).
 */
export function topLevelFor(repertoire: RepertoireService, filter: string): readonly VariationRecord[] {
  if (filter === 'all') return repertoire.getRootVariations()
  return repertoire
    .getVariationsByCategory(filter)
    .filter((variation) => !repertoire.getAncestry(variation.id).slice(0, -1).some((ancestor) => ancestor.category === filter))
}

/** Every variation in the order of the variation tree (parent first, then its children, depth first). */
export function variationsInTreeOrder(repertoire: RepertoireService): readonly VariationRecord[] {
  const ordered: VariationRecord[] = []
  const visit = (variation: VariationRecord): void => {
    ordered.push(variation)
    for (const child of repertoire.getChildren(variation.id)) visit(child)
  }
  for (const root of repertoire.getRootVariations()) visit(root)
  return ordered
}

/** The variation after `variationId` in tree order, or null at the end of the tree. */
export function nextVariationOf(repertoire: RepertoireService, variationId: string): VariationRecord | null {
  const ordered = variationsInTreeOrder(repertoire)
  const index = ordered.findIndex((variation) => variation.id === variationId)
  return index < 0 ? null : (ordered[index + 1] ?? null)
}
