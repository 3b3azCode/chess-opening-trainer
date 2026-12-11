/**
 * Pure geometry for the annotation overlay (BoardAnnotations.tsx). Coordinates are in squares:
 * the overlay's viewBox is 0 0 8 8, so one unit is one square at any board size.
 *
 * Layers, bottom to top: engine, hint, training, user. Each owner has its own layer, so the app
 * can replace its arrows without touching the user's drawings and the user's drawings always
 * sit on top. Square marks of the user become outlined circles; square marks of the app stay
 * square fills (board.mapping.ts), so the two never look alike.
 */
import type { Color, Square } from '@/chess'
import type { AnnotationStyle } from '@/themes/annotation-style'
import type { Annotation, AnnotationColor, AnnotationOwner } from '@/types/annotation.types'

export const LAYER_ORDER: readonly AnnotationOwner[] = ['engine', 'hint', 'training', 'user']

export interface Point {
  readonly x: number
  readonly y: number
}

export interface ArrowShape {
  readonly key: string
  readonly color: AnnotationColor
  /** Shaft from `start` to `shaftEnd` (round caps); the head is a triangle ending at its tip. */
  readonly start: Point
  readonly shaftEnd: Point
  readonly head: readonly [Point, Point, Point]
}

export interface CircleShape {
  readonly key: string
  readonly color: AnnotationColor
  readonly center: Point
  readonly radius: number
}

export interface AnnotationLayer {
  readonly owner: AnnotationOwner
  readonly arrows: readonly ArrowShape[]
  readonly circles: readonly CircleShape[]
}

export interface DrawingPreview {
  readonly from: Square
  readonly to: Square
  readonly color: AnnotationColor
}

/** Center of a square in overlay units, for the given board orientation. */
export function squareCenter(square: Square, orientation: Color): Point {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square.charAt(1))
  const col = orientation === 'w' ? file : 7 - file
  const row = orientation === 'w' ? 8 - rank : rank - 1
  return { x: col + 0.5, y: row + 0.5 }
}

export function arrowShape(from: Square, to: Square, color: AnnotationColor, orientation: Color, style: AnnotationStyle): ArrowShape {
  const start = squareCenter(from, orientation)
  const tip = squareCenter(to, orientation)
  const length = Math.hypot(tip.x - start.x, tip.y - start.y)
  const ux = (tip.x - start.x) / length
  const uy = (tip.y - start.y) / length
  const headLength = style.arrowWidth * style.headLength
  const halfHead = (style.arrowWidth * style.headWidth) / 2
  const base = { x: tip.x - ux * headLength, y: tip.y - uy * headLength }
  // The shaft ends inside the head, so the round cap never shows past the head's base.
  const inset = headLength * 0.75
  return {
    key: `${from}${to}`,
    color,
    start,
    shaftEnd: { x: tip.x - ux * inset, y: tip.y - uy * inset },
    head: [tip, { x: base.x - uy * halfHead, y: base.y + ux * halfHead }, { x: base.x + uy * halfHead, y: base.y - ux * halfHead }],
  }
}

export function circleShape(square: Square, color: AnnotationColor, orientation: Color, style: AnnotationStyle): CircleShape {
  return { key: square, color, center: squareCenter(square, orientation), radius: 0.5 - style.circleWidth / 2 }
}

/**
 * Overlay layers for the current annotations plus the shape being drawn (right button held:
 * a circle while still on the start square, an arrow once over another square).
 */
export function buildAnnotationLayers(
  annotations: readonly Annotation[],
  orientation: Color,
  style: AnnotationStyle,
  preview: DrawingPreview | null = null,
): AnnotationLayer[] {
  const layers: AnnotationLayer[] = []
  for (const owner of LAYER_ORDER) {
    const arrows = new Map<string, ArrowShape>()
    const circles = new Map<string, CircleShape>()
    for (const annotation of annotations) {
      if (annotation.owner !== owner) continue
      if (annotation.kind === 'arrow') {
        if (annotation.from === annotation.to) continue
        const shape = arrowShape(annotation.from, annotation.to, annotation.color, orientation, style)
        arrows.set(shape.key, shape)
      } else if (owner === 'user') {
        const shape = circleShape(annotation.square, annotation.color, orientation, style)
        circles.set(shape.key, shape)
      }
    }
    if (owner === 'user' && preview !== null) {
      if (preview.from === preview.to) {
        const shape = circleShape(preview.from, preview.color, orientation, style)
        circles.set(shape.key, shape)
      } else {
        const shape = arrowShape(preview.from, preview.to, preview.color, orientation, style)
        arrows.set(shape.key, shape)
      }
    }
    if (arrows.size > 0 || circles.size > 0) layers.push({ owner, arrows: [...arrows.values()], circles: [...circles.values()] })
  }
  return layers
}
