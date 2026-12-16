/**
 * Training configuration: defaults per mode, scope resolution against the REAL opening
 * registry, validation and URL (de)serialization. No option here is disconnected from data:
 * scopes are variation ids / categories of the opening, lines are repertoire lines.
 */
import type { Color } from '@/chess'
import type { LineRecord } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'
import type {
  OpponentStrategyId,
  ScopeSelection,
  SessionLength,
  StartPosition,
  TrainingConfig,
  TrainingMode,
} from './training.types'

export const OPPONENT_DELAY_OPTIONS = [300, 700, 1200] as const
export const ROUND_OPTIONS = [1, 3, 5, 10] as const
export const STRATEGIES: readonly OpponentStrategyId[] = ['random', 'weighted', 'weakness', 'fixed']
export const MODES: readonly TrainingMode[] = ['learn', 'guided', 'drill', 'review']

export function defaultConfig(openingId: string, mode: TrainingMode, side: Color = 'w'): TrainingConfig {
  const learn = mode === 'learn'
  return {
    openingId,
    mode,
    scope: { kind: 'all' },
    side,
    strategy: learn ? 'fixed' : 'random',
    length: learn ? { kind: 'rounds', count: 1 } : { kind: 'rounds', count: 3 },
    startFrom: 'standard',
    hintsEnabled: mode === 'guided' || learn,
    includeTraps: false,
    opponentDelayMs: 700,
    showBadges: true,
    engineFeedback: !learn,
  }
}

/** Variation ids selected by a scope (before descendants are added). */
export function scopeVariationIds(repertoire: RepertoireService, scope: ScopeSelection): string[] {
  switch (scope.kind) {
    case 'all':
      return repertoire.getRootVariations().map((variation) => variation.id)
    case 'variation':
      return repertoire.getVariation(scope.variationId) === null ? [] : [scope.variationId]
    case 'variations':
      return scope.variationIds.filter((id) => repertoire.getVariation(id) !== null)
    case 'category':
      return repertoire.getVariationsByCategory(scope.categoryId).map((variation) => variation.id)
  }
}

/** Lines of a scope (descendants included), principal lines first. */
export function scopeLines(repertoire: RepertoireService, scope: ScopeSelection): LineRecord[] {
  const seen = new Set<string>()
  const lines: LineRecord[] = []
  for (const id of scopeVariationIds(repertoire, scope)) {
    for (const line of repertoire.getLines(id, { includeDescendants: true })) {
      if (seen.has(line.id)) continue
      seen.add(line.id)
      lines.push(line)
    }
  }
  return lines
}

/** Lines that can be taught to the training side: no move of that side marked as a mistake. */
export function teachableLines(repertoire: RepertoireService, scope: ScopeSelection, side: Color): LineRecord[] {
  return scopeLines(repertoire, scope).filter((line) => !line.plies.some((ply) => ply.color === side && ply.role === 'mistake'))
}

/** The teaching line of a scope: the explicit line, else the first principal line. */
export function defaultTeachingLine(repertoire: RepertoireService, scope: ScopeSelection, side: Color): LineRecord | null {
  const lines = teachableLines(repertoire, scope, side)
  return lines.find((line) => line.kind === 'principal') ?? lines[0] ?? null
}

/** UCI path from the opening start to a variation's start position (null if not found). */
export function variationStartPath(repertoire: RepertoireService, variationId: string): readonly string[] | null {
  const variation = repertoire.getVariation(variationId)
  if (variation === null) return null
  if (variation.startPly === 0) return []
  const line = repertoire
    .getLines(variationId, { includeDescendants: true })
    .find((candidate) => candidate.plies[variation.startPly - 1]?.toKey === variation.startKey)
  return line === undefined ? null : line.plies.slice(0, variation.startPly).map((ply) => ply.uci)
}

export type ConfigIssue =
  | 'unknown-opening'
  | 'side-not-supported'
  | 'empty-scope'
  | 'unknown-line'
  | 'no-review-items'
  | 'start-needs-single-variation'

export function validateConfig(config: TrainingConfig, repertoire: RepertoireService | null): ConfigIssue[] {
  if (repertoire === null) return ['unknown-opening']
  const issues: ConfigIssue[] = []
  // Only content authored and validated for the opening's training side can be trained.
  if (config.side !== repertoire.opening.trainingSide) issues.push('side-not-supported')
  if (config.mode === 'review') {
    if ((config.reviewItems ?? []).length === 0) issues.push('no-review-items')
    return issues
  }
  if (scopeVariationIds(repertoire, config.scope).length === 0) issues.push('empty-scope')
  if (config.lineId !== undefined && !scopeLines(repertoire, config.scope).some((line) => line.id === config.lineId)) {
    issues.push('unknown-line')
  }
  if (config.startFrom === 'variation-start' && config.scope.kind !== 'variation') issues.push('start-needs-single-variation')
  return issues
}

// ------------------------------------------------------------- URL parameters

export function scopeToParam(scope: ScopeSelection): string {
  switch (scope.kind) {
    case 'all':
      return 'all'
    case 'variation':
      return `variation:${scope.variationId}`
    case 'variations':
      return `variations:${scope.variationIds.join(',')}`
    case 'category':
      return `category:${scope.categoryId}`
  }
}

export function parseScope(value: string | null): ScopeSelection | null {
  if (value === null || value === '' || value === 'all') return value === null ? null : { kind: 'all' }
  const [kind, rest = ''] = value.split(/:(.*)/s)
  if (rest === '') return null
  if (kind === 'variation') return { kind: 'variation', variationId: rest }
  if (kind === 'category') return { kind: 'category', categoryId: rest }
  if (kind === 'variations') return { kind: 'variations', variationIds: rest.split(',').filter(Boolean) }
  return null
}

function parseLength(value: string | null): SessionLength | null {
  if (value === 'all') return { kind: 'all-lines' }
  const count = Number(value)
  return Number.isInteger(count) && count >= 1 && count <= 50 ? { kind: 'rounds', count } : null
}

/**
 * Reads a configuration from URL parameters; unknown or invalid values fall back to defaults.
 * The side is not a URL parameter: it is the opening's training side (`sideOf`), White when unknown.
 */
export function configFromParams(
  params: URLSearchParams,
  mode: TrainingMode,
  fallbackOpening: string,
  sideOf: (openingId: string) => Color | undefined = () => undefined,
): TrainingConfig {
  const openingId = params.get('opening') ?? fallbackOpening
  const requestedMode = params.get('mode')
  const actualMode: TrainingMode =
    mode === 'learn' ? 'learn' : requestedMode === 'drill' || requestedMode === 'guided' ? requestedMode : mode
  const base = defaultConfig(openingId, actualMode, sideOf(openingId))
  const strategy = params.get('strategy')
  const start = params.get('start')
  const line = params.get('line')
  return {
    ...base,
    scope: parseScope(params.get('scope')) ?? base.scope,
    strategy: STRATEGIES.includes(strategy as OpponentStrategyId) ? (strategy as OpponentStrategyId) : base.strategy,
    length: parseLength(params.get('length')) ?? base.length,
    startFrom: start === 'variation-start' || start === 'standard' ? (start as StartPosition) : base.startFrom,
    includeTraps: params.get('traps') === '1' ? true : base.includeTraps,
    hintsEnabled: flag(params.get('hints'), base.hintsEnabled) && actualMode !== 'drill',
    showBadges: flag(params.get('badges'), base.showBadges),
    engineFeedback: flag(params.get('engine'), base.engineFeedback),
    opponentDelayMs: parseDelay(params.get('delay')) ?? base.opponentDelayMs,
    ...(line !== null && line !== '' ? { lineId: line } : {}),
  }
}

export function configToParams(config: TrainingConfig): URLSearchParams {
  const params = new URLSearchParams()
  params.set('opening', config.openingId)
  params.set('scope', scopeToParam(config.scope))
  if (config.mode === 'guided' || config.mode === 'drill') params.set('mode', config.mode)
  if (config.mode !== 'learn') {
    params.set('strategy', config.strategy)
    params.set('length', config.length.kind === 'all-lines' ? 'all' : String(config.length.count))
  }
  if (config.startFrom !== 'standard') params.set('start', config.startFrom)
  if (config.includeTraps) params.set('traps', '1')
  if (config.lineId !== undefined) params.set('line', config.lineId)
  const base = defaultConfig(config.openingId, config.mode, config.side)
  if (config.hintsEnabled !== base.hintsEnabled) params.set('hints', config.hintsEnabled ? '1' : '0')
  if (config.showBadges !== base.showBadges) params.set('badges', config.showBadges ? '1' : '0')
  if (config.engineFeedback !== base.engineFeedback) params.set('engine', config.engineFeedback ? '1' : '0')
  if (config.opponentDelayMs !== base.opponentDelayMs) params.set('delay', String(config.opponentDelayMs))
  return params
}

function flag(value: string | null, fallback: boolean): boolean {
  return value === '1' ? true : value === '0' ? false : fallback
}

function parseDelay(value: string | null): number | null {
  const delay = Number(value)
  return value !== null && (OPPONENT_DELAY_OPTIONS as readonly number[]).includes(delay) ? delay : null
}
