/** Styles, emojis and paths for opening data. Display text lives in src/i18n. */
import type { Difficulty, EndpointKind, LineKind, MoveRole } from '@/openings/opening.types'

/** Tailwind classes per role (badge background / text). */
export const ROLE_STYLES: Readonly<Record<MoveRole, string>> = {
  primary: 'bg-accent/20 text-accent',
  alternative: 'bg-sky-500/15 text-sky-300',
  opponent: 'bg-elevated text-fg-muted',
  illustrative: 'bg-elevated text-fg-subtle',
  mistake: 'bg-danger/20 text-danger',
  refutation: 'bg-warning/20 text-warning',
}

export const LINE_KIND_EMOJI: Readonly<Record<LineKind, string>> = {
  principal: '⭐',
  alternative: '🔀',
  'opponent-branch': '♟️',
  trap: '🪤',
}

export const ENDPOINT_EMOJI: Readonly<Record<EndpointKind, string>> = {
  'strategic-goal': '🎯',
  'tactical-result': '⚡',
  'outside-repertoire': '🚪',
  transposition: '🔁',
  'theory-limit': '🏁',
}

/** Number of filled dots (1-3) for a difficulty level. */
export const DIFFICULTY_LEVEL: Readonly<Record<Difficulty, number>> = { beginner: 1, intermediate: 2, advanced: 3 }

export function explorerPath(openingId: string, variationId?: string, lineId?: string): string {
  const params = new URLSearchParams()
  if (variationId !== undefined) params.set('variation', variationId)
  if (lineId !== undefined) params.set('line', lineId)
  const query = params.toString()
  return `/openings/${openingId}/explore${query.length > 0 ? `?${query}` : ''}`
}

/** Training route for a scope (Library buttons). `run` starts the session immediately. */
export function trainingPath(
  page: 'learn' | 'practice',
  openingId: string,
  scope: string,
  options: { mode?: 'guided' | 'drill' | 'smart' | 'mistakes'; length?: string; strategy?: string; run?: boolean } = {},
): string {
  const params = new URLSearchParams()
  params.set('opening', openingId)
  params.set('scope', scope)
  if (options.mode !== undefined) params.set('mode', options.mode)
  if (options.strategy !== undefined) params.set('strategy', options.strategy)
  if (options.length !== undefined) params.set('length', options.length)
  if (options.run !== false) params.set('run', '1')
  return `/${page}?${params.toString()}`
}
