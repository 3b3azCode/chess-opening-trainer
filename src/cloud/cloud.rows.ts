/**
 * Mapping between local records and database rows (supabase/migrations). Pure, so the tests can
 * insert the very same rows into a real PostgreSQL with RLS. Rows read back are validated: a
 * malformed row is skipped, never trusted.
 */
import type { PositionCard, SessionSummary } from '@/progress/progress.types'
import type { ChessAccounts, ChessProvider } from './auth.port'
import { isBoardThemeId, isPieceThemeId, parseAnnotationStyle, serializeAnnotationStyle } from '@/themes'
import type { RemoteLine, SyncedSettings } from './migration'
import { CARD_FORMAT_VERSION, SESSION_PAYLOAD_VERSION, SETTINGS_SCHEMA_VERSION } from './migration'

const iso = (ms: number | null): string | null => (ms === null ? null : new Date(ms).toISOString())
const ms = (value: unknown): number | null => {
  if (typeof value !== 'string') return null
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? null : parsed
}

export interface SessionRow {
  readonly id: string
  readonly opening_id: string
  readonly mode: string
  readonly ended_at: string
  readonly payload_version: number
  readonly payload: { readonly kind: 'summary'; readonly summary: SessionSummary }
}

export function sessionRow(summary: SessionSummary): SessionRow {
  return {
    id: summary.id,
    opening_id: summary.openingId,
    mode: summary.mode,
    ended_at: new Date(summary.endedAt).toISOString(),
    payload_version: SESSION_PAYLOAD_VERSION,
    payload: { kind: 'summary', summary },
  }
}

export function summaryFromRow(row: { payload?: unknown; payload_version?: unknown }): SessionSummary | null {
  if (row.payload_version !== SESSION_PAYLOAD_VERSION) return null
  const payload = row.payload as { kind?: unknown; summary?: Partial<SessionSummary> } | null
  const summary = payload?.kind === 'summary' ? payload.summary : undefined
  if (summary === undefined || typeof summary.id !== 'string' || typeof summary.endedAt !== 'number' || typeof summary.openingId !== 'string') return null
  return summary as SessionSummary
}

export interface CardRow {
  readonly card_id: string
  readonly opening_id: string
  readonly card_version: number
  readonly card: PositionCard
  readonly reviews: number
  readonly last_reviewed_at: string | null
  readonly due_at: string | null
}

export function cardRow(card: PositionCard): CardRow {
  return {
    card_id: card.id,
    opening_id: card.openingId,
    card_version: CARD_FORMAT_VERSION,
    card,
    reviews: card.stats.reviews,
    last_reviewed_at: iso(card.srs.lastReviewedAt),
    due_at: iso(card.srs.dueAt),
  }
}

export function cardFromRow(row: { card_id?: unknown; card_version?: unknown; card?: unknown }): PositionCard | null {
  if (row.card_version !== CARD_FORMAT_VERSION) return null
  const card = row.card as Partial<PositionCard> | null
  if (card === null || typeof card !== 'object' || card.id !== row.card_id || typeof card.srs?.dueAt !== 'number' || typeof card.stats?.reviews !== 'number') return null
  return card as PositionCard
}

export interface LineRow {
  readonly line_key: string
  readonly completions: number
  readonly last_completed_at: string | null
  readonly learned_at: string | null
}

export function lineRow(key: string, line: RemoteLine): LineRow {
  return { line_key: key, completions: line.completions, last_completed_at: iso(line.lastCompletedAt), learned_at: iso(line.learnedAt) }
}

export function lineFromRow(row: { completions?: unknown; last_completed_at?: unknown; learned_at?: unknown }): RemoteLine | null {
  if (typeof row.completions !== 'number' || row.completions < 0) return null
  return { completions: row.completions, lastCompletedAt: ms(row.last_completed_at), learnedAt: ms(row.learned_at) }
}

export interface SettingsRow {
  readonly schema_version: number
  readonly settings: SyncedSettings
  readonly field_updated_at: Readonly<Record<string, number>>
}

export function settingsFromRow(row: { settings?: unknown } | null): SyncedSettings {
  const raw = (row?.settings ?? {}) as Record<string, unknown>
  const settings: { -readonly [K in keyof SyncedSettings]: SyncedSettings[K] } = {}
  if (raw.theme === 'dark' || raw.theme === 'light') settings.theme = raw.theme
  if (raw.locale === 'en' || raw.locale === 'ar') settings.locale = raw.locale
  if (typeof raw.sound === 'boolean') settings.sound = raw.sound
  if (typeof raw.backdrop === 'boolean') settings.backdrop = raw.backdrop
  if (isBoardThemeId(raw.boardTheme)) settings.boardTheme = raw.boardTheme
  if (isPieceThemeId(raw.pieceTheme)) settings.pieceTheme = raw.pieceTheme
  if (typeof raw.coordinates === 'boolean') settings.coordinates = raw.coordinates
  if (typeof raw.legalMoves === 'boolean') settings.legalMoves = raw.legalMoves
  const annotations = parseAnnotationStyle(raw.annotations)
  if (annotations !== null) settings.annotations = serializeAnnotationStyle(annotations)
  return settings
}

/**
 * The time of the account's last progress reset lives in the settings row under this key (the
 * settings functions merge any key, newest stamp wins). It is not a user setting.
 */
export const PROGRESS_RESET_FIELD = 'progressResetAt'

export function progressResetFromRow(row: { settings?: unknown } | null): number {
  const value = ((row?.settings ?? {}) as Record<string, unknown>)[PROGRESS_RESET_FIELD]
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function settingsStampsFromRow(row: { field_updated_at?: unknown } | null): Record<string, number> {
  const raw = (row?.field_updated_at ?? {}) as Record<string, unknown>
  const stamps: Record<string, number> = {}
  for (const [key, value] of Object.entries(raw)) if (typeof value === 'number' && Number.isFinite(value)) stamps[key] = value
  return stamps
}

/** Adds the missing fields to the stored settings row, stamping only those fields. */
export function mergeSettingsRow(current: { settings?: unknown; field_updated_at?: unknown } | null, additions: SyncedSettings, now: number): SettingsRow {
  const settings = { ...settingsFromRow(current), ...additions }
  const stamps = { ...((current?.field_updated_at ?? {}) as Record<string, number>) }
  for (const key of Object.keys(additions)) stamps[key] = now
  return { schema_version: SETTINGS_SCHEMA_VERSION, settings, field_updated_at: stamps }
}

export function chessFromRows(rows: ReadonlyArray<{ provider?: unknown; username?: unknown }>): ChessAccounts {
  const accounts: Partial<Record<ChessProvider, string>> = {}
  for (const row of rows) {
    if ((row.provider === 'chesscom' || row.provider === 'lichess') && typeof row.username === 'string') accounts[row.provider] = row.username
  }
  return accounts
}
