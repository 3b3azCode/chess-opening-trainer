/**
 * Pure mapping from store / theme data to react-chessboard v5 options.
 * No React state, no chess rules: easy to unit test.
 */
import type { CSSProperties } from 'react'
import type { Arrow } from 'react-chessboard'
import type { Color, LegalMove, Square } from '@/chess'
import { resolveSquareHighlights } from '@/themes'
import type { BoardTheme, HighlightInput, SquareHighlight } from '@/themes'
import type {
  Annotation,
  AnnotationColor,
  AnnotationOwner,
  ArrowAnnotation,
  SquareAnnotation,
} from '@/types/annotation.types'

export type BoardOrientation = 'white' | 'black'

export function toBoardOrientation(color: Color): BoardOrientation {
  return color === 'w' ? 'white' : 'black'
}

export interface ArrowModifiers {
  readonly shiftKey: boolean
  readonly ctrlKey: boolean
  readonly altKey: boolean
}

/**
 * Right-drag color: plain = green, Shift = red, Ctrl = orange, Alt = blue.
 * (Matches the common convention of one default color plus modifier keys.)
 */
export function annotationColorFor(modifiers: ArrowModifiers): AnnotationColor {
  if (modifiers.altKey) return 'blue'
  if (modifiers.ctrlKey) return 'orange'
  if (modifiers.shiftKey) return 'red'
  return 'green'
}

/** Drawing order: earlier owners win when two arrows share the same path. */
const OWNER_PRIORITY: readonly AnnotationOwner[] = ['user', 'training', 'hint', 'engine']

export interface ArrowPreview {
  readonly from: Square
  readonly to: Square
  readonly color: AnnotationColor
}

/**
 * Converts annotations (plus an arrow being drawn) to react-chessboard arrows.
 * react-chessboard keys arrows by start/end square, so one arrow per path is kept.
 */
export function toBoardArrows(
  annotations: readonly Annotation[],
  theme: BoardTheme,
  preview: ArrowPreview | null = null,
): Arrow[] {
  const arrows = annotations
    .filter((annotation): annotation is ArrowAnnotation => annotation.kind === 'arrow')
    .slice()
    .sort((a, b) => OWNER_PRIORITY.indexOf(a.owner) - OWNER_PRIORITY.indexOf(b.owner))

  const byPath = new Map<string, Arrow>()
  const add = (from: Square, to: Square, color: AnnotationColor): void => {
    const key = `${from}-${to}`
    if (from === to || byPath.has(key)) return
    byPath.set(key, { startSquare: from, endSquare: to, color: theme.annotationColors[color] })
  }
  if (preview !== null) add(preview.from, preview.to, preview.color)
  for (const arrow of arrows) add(arrow.from, arrow.to, arrow.color)
  return [...byPath.values()]
}

export interface SquareStyleInput {
  readonly selectedSquare: Square | null
  readonly lastMove: { readonly from: Square; readonly to: Square } | null
  readonly checkSquare: Square | null
  readonly legalTargets: readonly LegalMove[]
  readonly annotations: readonly Annotation[]
}

/**
 * Per-square overlay styles. They are applied by react-chessboard to a
 * full-size layer on top of the base square color, so overlays are
 * translucent and composed as background layers (top layer first):
 *   legal marker > user/hint/engine square mark > fill (check > selected > lastMove)
 */
export function buildSquareStyles(
  input: SquareStyleInput,
  theme: BoardTheme,
): Record<string, CSSProperties> {
  const highlightInput: HighlightInput = {
    selectedSquare: input.selectedSquare,
    lastMove: input.lastMove,
    checkSquare: input.checkSquare,
    legalTargets: input.legalTargets.map((move) => ({
      to: move.to,
      isCapture: move.captured !== undefined,
    })),
  }
  const highlights = resolveSquareHighlights(highlightInput)

  const marks = new Map<Square, AnnotationColor>()
  const squareMarks = input.annotations
    .filter((annotation): annotation is SquareAnnotation => annotation.kind === 'square')
    .slice()
    .sort((a, b) => OWNER_PRIORITY.indexOf(b.owner) - OWNER_PRIORITY.indexOf(a.owner))
  // Lower priority first so higher priority owners overwrite them.
  for (const mark of squareMarks) marks.set(mark.square, mark.color)

  const styles: Record<string, CSSProperties> = {}
  for (const square of new Set<Square>([...highlights.keys(), ...marks.keys()])) {
    const layers = squareLayers(highlights.get(square), marks.get(square), theme)
    if (layers.length > 0) styles[square] = { backgroundImage: layers.join(', ') }
  }
  return styles
}

function squareLayers(
  highlight: SquareHighlight | undefined,
  mark: AnnotationColor | undefined,
  theme: BoardTheme,
): string[] {
  const layers: string[] = []
  if (highlight?.marker === 'dot') {
    layers.push(`radial-gradient(circle, ${theme.legalMoveDot} 25%, transparent 26%)`)
  } else if (highlight?.marker === 'capture') {
    layers.push(
      `radial-gradient(circle, transparent 79%, ${theme.legalCaptureRing} 80%, ${theme.legalCaptureRing} 95%, transparent 96%)`,
    )
  }
  if (mark !== undefined) layers.push(solid(theme.squareMarkColors[mark]))
  if (highlight?.fill === 'check') {
    layers.push(`radial-gradient(circle, ${theme.check} 0%, ${theme.check} 25%, transparent 75%)`)
  } else if (highlight?.fill !== undefined) {
    layers.push(solid(theme[highlight.fill]))
  }
  return layers
}

function solid(color: string): string {
  return `linear-gradient(${color}, ${color})`
}

export interface PromotionPlacement {
  /** 0..7, left to right as displayed. */
  readonly column: number
  /** true when the promotion rank is displayed at the top of the board. */
  readonly fromTop: boolean
}

/** Where to show the promotion picker so it covers the promotion square's file. */
export function promotionPlacement(
  to: Square,
  color: Color,
  orientation: Color,
): PromotionPlacement {
  const file = to.charCodeAt(0) - 'a'.charCodeAt(0)
  return {
    column: orientation === 'w' ? file : 7 - file,
    fromTop: color === orientation,
  }
}
