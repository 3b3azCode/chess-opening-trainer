/**
 * Square highlight composition with a defined precedence.
 *
 * Layers per square (bottom to top):
 *   1. base square color (light / dark)
 *   2. ONE fill overlay, chosen by precedence: check > selected > lastMove
 *   3. a legal-move marker (dot for empty targets, ring for captures),
 *      drawn independently of the fill
 *   4. annotations (marked squares, arrows) are drawn by the board on top
 *
 * Pure data in, pure data out: no React, no DOM, no chess rules.
 */
import type { Square } from '@/chess'
import type { BoardTheme } from './theme.types'

export type HighlightFill = 'check' | 'selected' | 'lastMove'
export type LegalMarker = 'dot' | 'capture'

/** Highest priority first. */
export const HIGHLIGHT_PRECEDENCE: readonly HighlightFill[] = ['check', 'selected', 'lastMove']

export interface SquareHighlight {
  readonly fill?: HighlightFill
  readonly marker?: LegalMarker
}

export interface HighlightInput {
  readonly selectedSquare: Square | null
  readonly lastMove: { readonly from: Square; readonly to: Square } | null
  readonly checkSquare: Square | null
  readonly legalTargets: readonly { readonly to: Square; readonly isCapture: boolean }[]
}

export function resolveSquareHighlights(input: HighlightInput): ReadonlyMap<Square, SquareHighlight> {
  const fills = new Map<Square, HighlightFill>()
  const assignFill = (square: Square | null, fill: HighlightFill): void => {
    if (square === null) return
    const current = fills.get(square)
    if (current === undefined || rank(fill) < rank(current)) fills.set(square, fill)
  }

  assignFill(input.lastMove?.from ?? null, 'lastMove')
  assignFill(input.lastMove?.to ?? null, 'lastMove')
  assignFill(input.selectedSquare, 'selected')
  assignFill(input.checkSquare, 'check')

  const markers = new Map<Square, LegalMarker>()
  for (const target of input.legalTargets) {
    // A capture ring wins if the same square shows up twice (e.g. several promotion moves).
    if (target.isCapture || !markers.has(target.to)) {
      markers.set(target.to, target.isCapture ? 'capture' : 'dot')
    }
  }

  const result = new Map<Square, SquareHighlight>()
  for (const square of new Set<Square>([...fills.keys(), ...markers.keys()])) {
    const fill = fills.get(square)
    const marker = markers.get(square)
    result.set(square, {
      ...(fill !== undefined ? { fill } : {}),
      ...(marker !== undefined ? { marker } : {}),
    })
  }
  return result
}

export function fillColor(theme: BoardTheme, fill: HighlightFill): string {
  return theme[fill]
}

function rank(fill: HighlightFill): number {
  return HIGHLIGHT_PRECEDENCE.indexOf(fill)
}
