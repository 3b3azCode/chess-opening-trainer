import type { GameSnapshot } from '@/chess'
import type { LineRecord } from '@/openings/opening.types'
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

/**
 * The move that opens a branch: the last move of its start sequence, numbered
 * ("1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5" → "3…Bc5", "… 4.c3" → "4.c3"). Empty for the root.
 */
export function branchMove(startMoves: string): string {
  const tokens = startMoves.trim().split(/\s+/).filter(Boolean)
  const last = tokens.at(-1)
  if (last === undefined) return ''
  if (/^\d+\./.test(last)) return last
  for (let index = tokens.length - 2; index >= 0; index -= 1) {
    const number = /^(\d+)\./.exec(tokens[index] ?? '')
    if (number !== null) return `${number[1]}…${last}`
  }
  return last
}

/** DOM id of a variation's card on the opening page (the variation map scrolls to it). */
export const variationCardId = (variationId: string): string => `var-card-${variationId}`
