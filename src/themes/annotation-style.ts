/**
 * Look of the board annotations drawn by the user and by the app (arrows and circles), in the
 * style of Lichess: thick round-capped shafts, proportional heads, thin outlined circles, one
 * shared opacity per layer so overlapping shapes never darken each other.
 *
 * Every value is data: Settings lets the user change colors, opacity and widths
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

const HEX = /^#[0-9a-f]{6}$/

/**
 * One canonical string per style, used for storage and account sync (settings are compared by
 * value). Arrowhead proportions are not user-editable, so they are not stored.
 */
export function serializeAnnotationStyle(style: AnnotationStyle): string {
  const round = (value: number): number => Math.round(value * 1000) / 1000
  return JSON.stringify({
    green: style.colors.green.toLowerCase(),
    red: style.colors.red.toLowerCase(),
    orange: style.colors.orange.toLowerCase(),
    blue: style.colors.blue.toLowerCase(),
    opacity: round(style.opacity),
    arrowWidth: round(style.arrowWidth),
    circleWidth: round(style.circleWidth),
  })
}

/** Reads a stored style; null when it is not one. Unusable fields fall back to the defaults. */
export function parseAnnotationStyle(text: unknown): AnnotationStyle | null {
  if (typeof text !== 'string' || text.length > 400) return null
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const fields = raw as Record<string, unknown>
  const colors: Partial<Record<AnnotationColor, string>> = {}
  for (const name of ANNOTATION_COLORS) {
    const value = fields[name]
    if (typeof value === 'string' && HEX.test(value)) colors[name] = value
  }
  const number = (value: unknown): number | undefined => (typeof value === 'number' ? value : undefined)
  return mergeAnnotationStyle(DEFAULT_ANNOTATION_STYLE, {
    colors,
    opacity: number(fields.opacity),
    arrowWidth: number(fields.arrowWidth),
    circleWidth: number(fields.circleWidth),
  })
}
