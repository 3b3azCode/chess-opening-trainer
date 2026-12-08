import type { CategoryTone } from '@/openings/opening.types'

export interface ToneClasses {
  /** Small badge (background + text). */
  readonly chip: string
  /** Emoji tile background. */
  readonly tile: string
  /** Leading accent border of a card (logical start side, so it flips in RTL). */
  readonly edge: string
  readonly text: string
}

/** Full class names (no string building) so Tailwind can see every class. */
export const TONES: Readonly<Record<CategoryTone, ToneClasses>> = {
  green: { chip: 'bg-emerald-500/15 text-emerald-300', tile: 'bg-emerald-500/15', edge: 'border-s-emerald-400', text: 'text-emerald-300' },
  sky: { chip: 'bg-sky-500/15 text-sky-300', tile: 'bg-sky-500/15', edge: 'border-s-sky-400', text: 'text-sky-300' },
  amber: { chip: 'bg-amber-500/15 text-amber-300', tile: 'bg-amber-500/15', edge: 'border-s-amber-400', text: 'text-amber-300' },
  red: { chip: 'bg-rose-500/15 text-rose-300', tile: 'bg-rose-500/15', edge: 'border-s-rose-400', text: 'text-rose-300' },
  orange: { chip: 'bg-orange-500/15 text-orange-300', tile: 'bg-orange-500/15', edge: 'border-s-orange-400', text: 'text-orange-300' },
  violet: { chip: 'bg-violet-500/15 text-violet-300', tile: 'bg-violet-500/15', edge: 'border-s-violet-400', text: 'text-violet-300' },
}

/**
 * One saturated color per category tone for branch lines, node rings and card accents. Used through
 * a `--tone` CSS variable and mixed with theme tokens, so it reads in both the dark and light themes.
 */
export const TONE_COLOR: Readonly<Record<CategoryTone, string>> = {
  green: '#10b981',
  sky: '#0ea5e9',
  amber: '#f59e0b',
  red: '#f43f5e',
  orange: '#f97316',
  violet: '#8b5cf6',
}
