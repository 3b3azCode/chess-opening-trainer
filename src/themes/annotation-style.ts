/**
 * Look of the board annotations drawn by the user and by the app (arrows and circles), in the
 * style of Lichess: thick round-capped shafts, proportional heads, thin outlined circles, one
 * shared opacity per layer so overlapping shapes never darken each other.
 *
 * Every value is data so Phase 8 Settings can let the user change colors, opacity and widths
 * (see src/stores/annotation-style.store.ts). Sizes are fractions of one square.
 */
import type { AnnotationColor } from '@/types/annotation.types'

export interface AnnotationStyle {
  /** Stroke color of arrows and circles, per annotation color. */
  readonly colors: Readonly<Record<AnnotationColor, string>>
  /** Opacity of each annotation layer (applied to the layer, not to every shape). */
  readonly opacity: number
  /** Arrow shaft width. */
  readonly arrowWidth: number
  /** Arrowhead length and width, as multiples of the shaft width. */
  readonly headLength: number
  readonly headWidth: number
  /** Circle outline width. */
  readonly circleWidth: number
}

export const ANNOTATION_COLORS: readonly AnnotationColor[] = ['green', 'red', 'orange', 'blue']

export const DEFAULT_ANNOTATION_STYLE: AnnotationStyle = {
  colors: {
    green: '#15781b',
    red: '#882020',
    orange: '#e68f00',
    blue: '#003088',
  },
  opacity: 0.68,
  arrowWidth: 0.16,
  headLength: 2.6,
  headWidth: 3.2,
  circleWidth: 0.07,
}

/** Clamped merge of a partial style (for settings input): keeps every value drawable. */
export function mergeAnnotationStyle(base: AnnotationStyle, patch: Partial<Omit<AnnotationStyle, 'colors'>> & { colors?: Partial<Record<AnnotationColor, string>> }): AnnotationStyle {
  const clamp = (value: number | undefined, fallback: number, min: number, max: number): number =>
    value === undefined || !Number.isFinite(value) ? fallback : Math.min(max, Math.max(min, value))
  return {
    colors: { ...base.colors, ...patch.colors },
    opacity: clamp(patch.opacity, base.opacity, 0.2, 1),
    arrowWidth: clamp(patch.arrowWidth, base.arrowWidth, 0.06, 0.3),
    headLength: clamp(patch.headLength, base.headLength, 1.5, 4),
    headWidth: clamp(patch.headWidth, base.headWidth, 2, 5),
    circleWidth: clamp(patch.circleWidth, base.circleWidth, 0.03, 0.15),
  }
}
