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
