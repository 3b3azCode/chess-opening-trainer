/**
 * Consent-based migration of this browser's guest data into an account (Phase 7.5.3). Pure:
 * reading the browser and talking to the server happen elsewhere.
 *
 * Guarantees:
 * - Idempotent: sessions are keyed by their id (insert-if-absent), cards / lines / usernames by
 *   their natural key. Running the import twice, or on two devices, never duplicates anything.
 * - No data loss: nothing local is deleted, and a remote record is only replaced by a local one
 *   that is strictly "further along" (merge rules below). Remote-only records are never touched.
 * - Settings fill gaps only: a setting the account already has (from another device) is kept.
 *
 * Merge rules:
 * - Session summaries are immutable: union by id.
 * - Position cards: the copy with more reviews wins; on equal reviews the later lastReviewedAt;
 *   on a full tie the remote copy is kept (no needless write).
 * - Line progress: completions = max, lastCompletedAt = max, learnedAt = max (counters only grow),
 *   exploredAt = the earliest (the first time the line was read in the explorer).
 */
import type { ChessAccounts, ChessProvider } from './auth.port'
import { CHESS_USERNAME } from './auth.port'
import type { LineProgress, PositionCard, ProgressState, SessionSummary } from '@/progress/progress.types'
import type { BoardThemeId, PieceThemeId } from '@/themes'

export const CARD_FORMAT_VERSION = 1
export const SESSION_PAYLOAD_VERSION = 1
export const SETTINGS_SCHEMA_VERSION = 1

/** Settings that follow the account (device-only layout such as the sidebar width stays local). */
export interface SyncedSettings {
  readonly theme?: 'dark' | 'light'
  readonly locale?: 'en' | 'ar'
  readonly sound?: boolean
  readonly backdrop?: boolean
  readonly boardTheme?: BoardThemeId
  readonly pieceTheme?: PieceThemeId
  readonly coordinates?: boolean
  readonly legalMoves?: boolean
  /** Arrow and circle style as the canonical string of serializeAnnotationStyle. */
  readonly annotations?: string
}

export const SETTING_KEYS: ReadonlyArray<keyof SyncedSettings> = [
  'theme', 'locale', 'sound', 'backdrop', 'boardTheme', 'pieceTheme', 'coordinates', 'legalMoves', 'annotations',
]

export interface LocalData {
  readonly progress: ProgressState
  readonly settings: SyncedSettings
  readonly chess: ChessAccounts
}

export interface RemoteLine {
  readonly completions: number
  readonly lastCompletedAt: number | null
  readonly learnedAt: number | null
  /** LEARN stage: first time the line was read to its end in the explorer (absent: never, or an older account). */
  readonly exploredAt?: number | null
}

export interface RemoteData {
  readonly sessionIds: ReadonlySet<string>
  /** Session summaries of the account (used by sync to pull other devices' sessions). */
  readonly sessions: readonly SessionSummary[]
  readonly cards: Readonly<Record<string, PositionCard>>
  readonly lines: Readonly<Record<string, RemoteLine>>
  readonly settings: SyncedSettings
  /** Client time (ms) of the last change of each setting field. */
  readonly settingsStamps: Readonly<Record<string, number>>
  /** Time (ms) of the account's last progress reset; older training on any device is dropped. */
  readonly progressResetAt?: number
  readonly chess: ChessAccounts
}

export interface MigrationPlan {
  readonly sessions: readonly SessionSummary[]
  readonly cards: readonly PositionCard[]
  readonly lines: ReadonlyArray<{ readonly key: string; readonly line: RemoteLine }>
  /** Only the fields the account does not have yet; null when there is nothing to add. */
  readonly settings: SyncedSettings | null
  readonly chess: ReadonlyArray<{ readonly provider: ChessProvider; readonly username: string }>
}

export interface LocalSummary {
  readonly sessions: number
  readonly positions: number
  readonly lines: number
  readonly settings: number
  readonly chess: number
}

export function summarizeLocal(local: LocalData): LocalSummary {
  return {
    sessions: local.progress.sessions.length,
    positions: Object.keys(local.progress.cards).length,
    lines: localLines(local.progress).size,
    settings: SETTING_KEYS.filter((key) => local.settings[key] !== undefined).length,
    chess: Object.keys(local.chess).length,
  }
}

/** True when there is training data worth offering to import (settings alone are not asked about). */
export function hasLocalProgress(local: LocalData): boolean {
  const summary = summarizeLocal(local)
  return summary.sessions + summary.positions + summary.lines > 0
}

/** Lines from completions and from Learn lessons, in the remote shape. */
export function localLines(progress: ProgressState): Map<string, RemoteLine> {
  const lines = new Map<string, RemoteLine>()
  for (const [key, line] of Object.entries(progress.lines) as Array<[string, LineProgress]>) {
    lines.set(key, { completions: line.completions, lastCompletedAt: line.lastCompletedAt, learnedAt: null })
  }
  for (const [key, at] of Object.entries(progress.learned)) {
    const current = lines.get(key)
    lines.set(key, { ...current, completions: current?.completions ?? 0, lastCompletedAt: current?.lastCompletedAt ?? null, learnedAt: at })
  }
  for (const [key, at] of Object.entries(progress.explored ?? {})) {
    const current = lines.get(key)
    lines.set(key, { completions: current?.completions ?? 0, lastCompletedAt: current?.lastCompletedAt ?? null, learnedAt: current?.learnedAt ?? null, exploredAt: at })
  }
  return lines
}

const maxOrNull = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b))

export function mergeLine(local: RemoteLine, remote: RemoteLine | undefined): RemoteLine {
  if (remote === undefined) return local
  return {
    completions: Math.max(local.completions, remote.completions),
    lastCompletedAt: maxOrNull(local.lastCompletedAt, remote.lastCompletedAt),
    learnedAt: maxOrNull(local.learnedAt, remote.learnedAt),
    // Only present when known, so lines without a Learn stage keep their shape.
    ...withExplored(minOrNull(local.exploredAt ?? null, remote.exploredAt ?? null)),
  }
}

const withExplored = (at: number | null): { exploredAt?: number } => (at === null ? {} : { exploredAt: at })

function minOrNull(a: number | null, b: number | null): number | null {
  if (a === null) return b
  if (b === null) return a
  return Math.min(a, b)
}

const sameLine = (a: RemoteLine, b: RemoteLine): boolean =>
  a.completions === b.completions && a.lastCompletedAt === b.lastCompletedAt && a.learnedAt === b.learnedAt && (a.exploredAt ?? null) === (b.exploredAt ?? null)

/** True when the local card is strictly further along: more reviews, or as many but a later one. */
export function localWins(local: PositionCard, remote: PositionCard | undefined): boolean {
  if (remote === undefined) return true
  if (local.stats.reviews !== remote.stats.reviews) return local.stats.reviews > remote.stats.reviews
  return (local.srs.lastReviewedAt ?? 0) > (remote.srs.lastReviewedAt ?? 0)
}

/** The card to keep (the remote copy on a full tie, so a tie never causes a write). */
export function mergeCard(local: PositionCard, remote: PositionCard | undefined): PositionCard {
  return remote === undefined || localWins(local, remote) ? local : remote
}

function validChess(chess: ChessAccounts): Array<{ provider: ChessProvider; username: string }> {
  return (Object.entries(chess) as Array<[ChessProvider, string | undefined]>)
    .filter((entry): entry is [ChessProvider, string] => typeof entry[1] === 'string' && CHESS_USERNAME.test(entry[1]))
    .map(([provider, username]) => ({ provider, username }))
}

export function planMigration(local: LocalData, remote: RemoteData): MigrationPlan {
  const sessions = local.progress.sessions.filter((session) => !remote.sessionIds.has(session.id))

  const cards = Object.values(local.progress.cards).filter((card) => localWins(card, remote.cards[card.id]))

  const lines: Array<{ key: string; line: RemoteLine }> = []
  for (const [key, line] of localLines(local.progress)) {
    const remoteLine = remote.lines[key]
    const merged = mergeLine(line, remoteLine)
    if (remoteLine === undefined || !sameLine(merged, remoteLine)) lines.push({ key, line: merged })
  }

  const missing: Record<string, unknown> = {}
  for (const key of SETTING_KEYS) {
    if (local.settings[key] !== undefined && remote.settings[key] === undefined) missing[key] = local.settings[key]
  }
  const settings = Object.keys(missing).length === 0 ? null : (missing as SyncedSettings)

  const chess = validChess(local.chess).filter(({ provider }) => remote.chess[provider] === undefined)

  return { sessions, cards, lines, settings, chess }
}

export function planIsEmpty(plan: MigrationPlan): boolean {
  return plan.sessions.length + plan.cards.length + plan.lines.length + plan.chess.length === 0 && plan.settings === null
}

/**
 * Identifies the local data that was imported, so the prompt is not repeated for the same data
 * but is offered again when new guest progress appears later.
 */
export function localFingerprint(progress: ProgressState): string {
  const sessions = progress.sessions.map((session) => session.id).sort()
  let reviews = 0
  for (const card of Object.values(progress.cards)) reviews += card.stats.reviews
  const lines = localLines(progress)
  let completions = 0
  for (const line of lines.values()) completions += line.completions + (line.learnedAt === null ? 0 : 1) + (line.exploredAt === null ? 0 : 1)
  return `s${sessions.length}:${sessions.at(-1) ?? ''}|c${Object.keys(progress.cards).length}:${reviews}|l${lines.size}:${completions}`
}

/** After the upload: every planned record must now be on the server. */
export function verifyMigration(plan: MigrationPlan, after: RemoteData): { readonly ok: boolean; readonly missing: number } {
  let missing = plan.sessions.filter((session) => !after.sessionIds.has(session.id)).length
  missing += plan.cards.filter((card) => (after.cards[card.id]?.stats.reviews ?? -1) < card.stats.reviews).length
  missing += plan.lines.filter(({ key, line }) => (after.lines[key]?.completions ?? -1) < line.completions).length
  missing += plan.chess.filter(({ provider }) => after.chess[provider] === undefined).length
  return { ok: missing === 0, missing }
}
