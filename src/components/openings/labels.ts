import type { Difficulty, EndpointKind, LineKind, MoveRole } from '@/openings/opening.types'

export const ROLE_LABELS: Readonly<Record<MoveRole, string>> = {
  primary: 'Repertoire move',
  alternative: 'Alternative',
  opponent: 'Opponent reply',
  illustrative: 'Illustration',
  mistake: 'Mistake',
  refutation: 'Refutation',
}

/** Tailwind classes per role (badge background / text). */
export const ROLE_STYLES: Readonly<Record<MoveRole, string>> = {
  primary: 'bg-accent/20 text-accent',
  alternative: 'bg-sky-500/15 text-sky-300',
  opponent: 'bg-elevated text-fg-muted',
  illustrative: 'bg-elevated text-fg-subtle',
  mistake: 'bg-danger/20 text-danger',
  refutation: 'bg-warning/20 text-warning',
}

export const LINE_KIND_LABELS: Readonly<Record<LineKind, string>> = {
  principal: 'Main line',
  alternative: 'White alternative',
  'opponent-branch': 'Black alternative',
  trap: 'Trap',
}

export const ENDPOINT_LABELS: Readonly<Record<EndpointKind, string>> = {
  'strategic-goal': 'Strategic goal reached',
  'tactical-result': 'Tactical result',
  'outside-repertoire': 'Leaves the repertoire',
  transposition: 'Transposition',
  'theory-limit': 'End of covered theory',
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

export const DIFFICULTY_LABELS: Readonly<Record<Difficulty, string>> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

export function explorerPath(openingId: string, variationId?: string, lineId?: string): string {
  const params = new URLSearchParams()
  if (variationId !== undefined) params.set('variation', variationId)
  if (lineId !== undefined) params.set('line', lineId)
  const query = params.toString()
  return `/openings/${openingId}/explore${query.length > 0 ? `?${query}` : ''}`
}
