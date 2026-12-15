/**
 * Central visual registry for move classification badges. Every component that shows a
 * classification (board overlay, move list, feedback panel, summary) reads its colors and
 * artwork from here; no classification color is hardcoded elsewhere.
 *
 * Original artwork: solid shapes on a 24 × 24 disc, bold enough to read at 18px. Every color gives
 * the white shape a contrast of at least 3:1. No Chess.com assets are used.
 */
import type { BadgeKind } from '@/training/move-classification.types'

export interface BadgeStyle {
  readonly background: string
  readonly foreground: string
  /** SVG shapes in the foreground color, on a 24 × 24 canvas. null = a turning loader. */
  readonly glyph: string | null
}

const bang = (x: number): string => `<path d="M${x - 1.75} 6.3a1.75 1.75 0 0 1 3.5 0l-.45 6.6a1.3 1.3 0 0 1-2.6 0z"/><circle cx="${x}" cy="17.4" r="1.75"/>`
const query = (x: number): string =>
  `<path d="M${x - 2.9} 8.2a2.95 2.95 0 1 1 4.6 2.5c-1.1.75-1.7 1.3-1.7 2.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x}" cy="17.4" r="1.7"/>`
const cross = '<path d="m8 8 8 8m0-8-8 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'

const GLYPHS = {
  book: '<path d="M11.2 8.1C9.7 7 7.8 6.6 5.9 6.7c-.5 0-.9.4-.9.9v7.7c0 .5.4.9.9.9 1.9 0 3.8.4 5.3 1.5zM12.8 8.1c1.5-1.1 3.4-1.5 5.3-1.4.5 0 .9.4.9.9v7.7c0 .5-.4.9-.9.9-1.9 0-3.8.4-5.3 1.5z"/>',
  star: '<path d="m12 5.4 2 4.3 4.7.6-3.4 3.2.9 4.6-4.2-2.3-4.2 2.3.9-4.6-3.4-3.2 4.7-.6z" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>',
  thumb: '<rect x="5.3" y="10.6" width="3" height="7.2" rx="1"/><path d="M9.5 11.1 12 6c.5-1 2.6-.8 2.6 1.1 0 .9-.3 1.8-.6 2.7h3.2c1.3 0 2.1 1.1 1.7 2.3l-1.3 4.2c-.3.9-1 1.5-2 1.5h-4.3c-1 0-1.8-.8-1.8-1.8z"/>',
  check: '<path d="m7 12.4 3.4 3.4L17 8.9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  minus: '<path d="M8 12h8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>',
} as const

/** The whole badge (disc, light from above, shape) as an SVG image address. */
export function badgeArtwork(kind: BadgeKind): string {
  const { background, glyph } = CLASSIFICATION_BADGES[kind]
  return discArtwork(background, glyph ?? '')
}

/** The checkmate badge on the mated king's square: the same disc, with the "#" of checkmate notation. */
export const CHECKMATE_BADGE = { background: '#c93636', foreground: '#ffffff' } as const
export function checkmateBadgeArtwork(): string {
  const hash = '<path d="M10.4 6.4 9 17.6M15.4 6.4 14 17.6M6.9 10h10.6M6.5 14h10.6" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/>'
  return discArtwork(CHECKMATE_BADGE.background, hash)
}

function discArtwork(background: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><defs><linearGradient id="l" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".14"/></linearGradient></defs><circle cx="12" cy="12" r="11.8" fill="${background}"/><circle cx="12" cy="12" r="11.8" fill="url(#l)"/><g fill="#fff">${glyph}</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export const CLASSIFICATION_BADGES: Readonly<Record<BadgeKind, BadgeStyle>> = {
  brilliant: { background: '#0f9892', foreground: '#ffffff', glyph: bang(8.6) + bang(15.4) },
  great: { background: '#3f84c6', foreground: '#ffffff', glyph: bang(12) },
  book: { background: '#9a7a58', foreground: '#ffffff', glyph: GLYPHS.book },
  best: { background: '#5f9c36', foreground: '#ffffff', glyph: GLYPHS.star },
  excellent: { background: '#3a9a68', foreground: '#ffffff', glyph: GLYPHS.thumb },
  good: { background: '#6b8c80', foreground: '#ffffff', glyph: GLYPHS.check },
  inaccuracy: { background: '#c4860a', foreground: '#ffffff', glyph: query(8.6) + bang(16.4) },
  mistake: { background: '#da701c', foreground: '#ffffff', glyph: query(12) },
  miss: { background: '#e0584c', foreground: '#ffffff', glyph: cross },
  blunder: { background: '#c42d2d', foreground: '#ffffff', glyph: query(8) + query(16) },
  'missed-win': { background: '#b65a82', foreground: '#ffffff', glyph: cross },
  'opening-mistake': { background: '#b5552b', foreground: '#ffffff', glyph: cross },
  unclassified: { background: '#5f6673', foreground: '#ffffff', glyph: GLYPHS.minus },
  pending: { background: '#3a404b', foreground: '#c3cad6', glyph: null },
}
