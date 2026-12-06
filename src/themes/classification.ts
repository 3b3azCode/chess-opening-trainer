/**
 * Central visual registry for move classification badges. Every component that shows a
 * classification (board overlay, move list, feedback panel, summary) reads its colors and
 * symbols from here; no classification color is hardcoded elsewhere.
 *
 * Original styling (Lucide icons and typographic symbols). No Chess.com assets are used.
 */
import type { BadgeKind } from '@/training/move-classification.types'

export type BadgeIcon = 'book' | 'star' | 'check-check' | 'check' | 'x' | 'loader' | 'minus' | null

export interface BadgeStyle {
  readonly background: string
  readonly foreground: string
  /** Lucide icon, or null when `symbol` is used. */
  readonly icon: BadgeIcon
  /** Typographic symbol (?!, ?, ??, !, !!) when there is no icon. */
  readonly symbol: string | null
}

export const CLASSIFICATION_BADGES: Readonly<Record<BadgeKind, BadgeStyle>> = {
  book: { background: '#a88865', foreground: '#ffffff', icon: 'book', symbol: null },
  best: { background: '#81b64c', foreground: '#ffffff', icon: 'star', symbol: null },
  excellent: { background: '#5d9948', foreground: '#ffffff', icon: 'check-check', symbol: null },
  good: { background: '#8aa37b', foreground: '#ffffff', icon: 'check', symbol: null },
  inaccuracy: { background: '#e6b82e', foreground: '#1f1e1b', icon: null, symbol: '?!' },
  mistake: { background: '#e58a2c', foreground: '#ffffff', icon: null, symbol: '?' },
  blunder: { background: '#d4433a', foreground: '#ffffff', icon: null, symbol: '??' },
  // Reserved for Phase 6 (never assigned by the Phase 5 heuristics).
  great: { background: '#5c8bb0', foreground: '#ffffff', icon: null, symbol: '!' },
  brilliant: { background: '#22a99a', foreground: '#ffffff', icon: null, symbol: '!!' },
  'missed-win': { background: '#c06a8f', foreground: '#ffffff', icon: 'x', symbol: null },
  miss: { background: '#ee6a5b', foreground: '#ffffff', icon: 'x', symbol: null },
  'opening-mistake': { background: '#b5552b', foreground: '#ffffff', icon: 'x', symbol: null },
  unclassified: { background: '#5b5853', foreground: '#e6e4e0', icon: 'minus', symbol: null },
  pending: { background: '#3c3935', foreground: '#bababa', icon: 'loader', symbol: null },
}
