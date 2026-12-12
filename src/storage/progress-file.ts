/**
 * Progress backup files: export and import of long-term progress (Phase 8.3). Pure.
 *
 * Format: { app, kind: "progress", version: 1, exportedAt, progress: ProgressState }. Only training
 * progress is in the file: no account, email, username, settings or reviewed games.
 *
 * A file is untrusted input: every record is checked field by field and rebuilt from known fields;
 * unusable records are skipped and counted. Importing MERGES with the sync rules (sync.ts), so it
 * never lowers or removes what is already there, and importing twice changes nothing.
 */
import { localLines } from '@/cloud/migration'
import { pullProgress } from '@/cloud/sync'
import type { LineProgress, PositionCard, ProgressState, SessionSummary } from '@/progress/progress.types'
import { EMPTY_PROGRESS, PROGRESS_VERSION, cardId } from '@/progress/progress.types'
import type { ScopeSelection } from '@/training/training.types'

export const PROGRESS_FILE_APP = 'chess-opening-trainer'
export const PROGRESS_FILE_VERSION = 1
export const MAX_PROGRESS_FILE_BYTES = 10 * 1024 * 1024

export type ProgressFileError = 'too-large' | 'not-progress' | 'newer-version' | 'empty'

export type ProgressFileResult =
  | { readonly ok: true; readonly progress: ProgressState; readonly skipped: number }
  | { readonly ok: false; readonly error: ProgressFileError }

export function progressFileText(progress: ProgressState, now: number): string {
  return JSON.stringify({
    app: PROGRESS_FILE_APP,
    kind: 'progress',
    version: PROGRESS_FILE_VERSION,
    exportedAt: new Date(now).toISOString(),
    progress,
  })
}

export function progressFileName(now: number): string {
  const date = new Date(now)
  const two = (value: number): string => String(value).padStart(2, '0')
  return `chess-opening-progress-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`
}

// ------------------------------------------------------------------------------------------------
// Field checks (the database has matching size limits, so an imported record can always sync).
// ------------------------------------------------------------------------------------------------
const YEAR_2100 = 4_102_444_800_000
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/
const MODES: readonly unknown[] = ['learn', 'guided', 'drill', 'review']
const SOURCES: readonly unknown[] = ['session', 'smart', 'mistakes']
const OUTCOMES: readonly unknown[] = ['first-try', 'after-retry', 'hinted', 'revealed']
const GRADES: readonly unknown[] = [1, 2, 3, 5]

type Fields = Record<string, unknown>
const isRecord = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max
const isTime = (value: unknown): value is number => typeof value === 'number' && value > 0 && value < YEAR_2100
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1_000_000
const isAmount = (value: unknown, max: number): value is number => typeof value === 'number' && value >= 0 && value <= max
const isTexts = (value: unknown, max: number, length: number): value is string[] =>
  Array.isArray(value) && value.length <= max && value.every((item) => isText(item, length))

function readCard(value: unknown): PositionCard | null {
  if (!isRecord(value) || !isRecord(value.srs) || !isRecord(value.stats)) return null
  const { openingId, key, startFen, history, variationIds, expectedSan, srs, stats, lastOutcome, lastMistakeAt } = value
  if (!isText(openingId, 100) || !isText(key, 190) || !isText(startFen, 100)) return null
  if (!isTexts(history, 200, 5) || !history.every((move) => UCI.test(move))) return null
  if (!isTexts(variationIds, 100, 100) || !isTexts(expectedSan, 50, 10)) return null
  if (!OUTCOMES.includes(lastOutcome) || !(lastMistakeAt === null || isTime(lastMistakeAt))) return null
  if (!isAmount(srs.ease, 10) || !isAmount(srs.intervalDays, 3650) || !isCount(srs.repetitions) || !isCount(srs.lapses)) return null
  if (!isTime(srs.dueAt) || !isTime(srs.lastReviewedAt) || !GRADES.includes(srs.lastGrade)) return null
  const { reviews, firstTry, afterRetry, hinted, revealed, wrongAttempts } = stats
  if (!isCount(reviews) || !isCount(firstTry) || !isCount(afterRetry) || !isCount(hinted) || !isCount(revealed) || !isCount(wrongAttempts)) return null
  return {
    id: cardId(openingId, key),
    openingId, key, startFen, history, variationIds, expectedSan,
    srs: {
      ease: srs.ease, intervalDays: srs.intervalDays, repetitions: srs.repetitions, lapses: srs.lapses,
      dueAt: srs.dueAt, lastReviewedAt: srs.lastReviewedAt, lastGrade: srs.lastGrade as PositionCard['srs']['lastGrade'],
    },
    stats: { reviews, firstTry, afterRetry, hinted, revealed, wrongAttempts },
    lastOutcome: lastOutcome as PositionCard['lastOutcome'],
    lastMistakeAt,
  }
}

function readScope(value: unknown): ScopeSelection | null {
  if (!isRecord(value)) return null
  if (value.kind === 'all') return { kind: 'all' }
  if (value.kind === 'variation' && isText(value.variationId, 100)) return { kind: 'variation', variationId: value.variationId }
  if (value.kind === 'variations' && isTexts(value.variationIds, 500, 100)) return { kind: 'variations', variationIds: value.variationIds }
  if (value.kind === 'category' && isText(value.categoryId, 100)) return { kind: 'category', categoryId: value.categoryId }
  return null
}

function readSession(value: unknown): SessionSummary | null {
  if (!isRecord(value)) return null
  const { id, openingId, mode, reviewSource, endedAt, durationMs, positions, firstTry, mistakes, hints, reveals, roundsCompleted } = value
  const scope = readScope(value.scope)
  if (scope === null || !isText(id, 100) || !isText(openingId, 100) || !MODES.includes(mode) || !isTime(endedAt)) return null
  if (!isAmount(durationMs, YEAR_2100) || !isCount(positions) || !isCount(firstTry) || !isCount(mistakes)) return null
  if (!isCount(hints) || !isCount(reveals) || !isCount(roundsCompleted)) return null
  return {
    id, openingId, scope, endedAt, durationMs, positions, firstTry, mistakes, hints, reveals, roundsCompleted,
    mode: mode as SessionSummary['mode'],
    ...(SOURCES.includes(reviewSource) ? { reviewSource: reviewSource as SessionSummary['reviewSource'] } : {}),
  }
}

const readLine = (value: unknown): LineProgress | null =>
  isRecord(value) && isCount(value.completions) && value.completions > 0 && isTime(value.lastCompletedAt)
    ? { completions: value.completions, lastCompletedAt: value.lastCompletedAt }
    : null

export function parseProgressFile(text: string): ProgressFileResult {
  if (text.length > MAX_PROGRESS_FILE_BYTES) return { ok: false, error: 'too-large' }
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return { ok: false, error: 'not-progress' }
  }
  if (!isRecord(file) || file.app !== PROGRESS_FILE_APP || file.kind !== 'progress' || typeof file.version !== 'number') return { ok: false, error: 'not-progress' }
  const raw = file.progress
  if (file.version > PROGRESS_FILE_VERSION || (isRecord(raw) && typeof raw.version === 'number' && raw.version > PROGRESS_VERSION)) {
    return { ok: false, error: 'newer-version' }
  }
  if (!isRecord(raw)) return { ok: false, error: 'not-progress' }

  let skipped = 0
  const keep = <T>(entries: ReadonlyArray<readonly [string, T | null]>): Array<readonly [string, T]> =>
    entries.filter((entry): entry is readonly [string, T] => {
      const usable = entry[1] !== null && isText(entry[0], 300)
      if (!usable) skipped += 1
      return usable
    })
  const entriesOf = (value: unknown): Array<[string, unknown]> => (isRecord(value) ? Object.entries(value) : [])

  const cards = keep(entriesOf(raw.cards).map(([, value]) => {
    const card = readCard(value)
    return [card?.id ?? '', card] as const
  }))
  const sessions = keep((Array.isArray(raw.sessions) ? raw.sessions : []).map((value: unknown) => {
    const session = readSession(value)
    return [session?.id ?? '', session] as const
  }))
  const lines = keep(entriesOf(raw.lines).map(([key, value]) => [key, key.includes('|') ? readLine(value) : null] as const))
  const learned = keep(entriesOf(raw.learned).map(([key, value]) => [key, key.includes('|') && isTime(value) ? value : null] as const))

  if (cards.length + sessions.length + lines.length + learned.length === 0) return { ok: false, error: 'empty' }
  return {
    ok: true,
    skipped,
    progress: {
      ...EMPTY_PROGRESS,
      cards: Object.fromEntries(cards),
      sessions: [...new Map(sessions).values()],
      lines: Object.fromEntries(lines),
      learned: Object.fromEntries(learned),
    },
  }
}

export interface ProgressMerge {
  /** The same object as `local` when the file had nothing new. */
  readonly progress: ProgressState
  readonly sessionsAdded: number
  readonly positionsUpdated: number
}

export function mergeProgressFile(local: ProgressState, incoming: ProgressState): ProgressMerge {
  const progress = pullProgress(local, {
    sessions: incoming.sessions,
    cards: incoming.cards,
    lines: Object.fromEntries(localLines(incoming)),
  })
  const known = new Set(local.sessions.map((session) => session.id))
  return {
    progress,
    sessionsAdded: progress.sessions.filter((session) => !known.has(session.id)).length,
    positionsUpdated: Object.entries(progress.cards).filter(([id, card]) => local.cards[id] !== card).length,
  }
}
