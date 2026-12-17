/**
 * Versioned local storage of long-term progress (localStorage key "cot.progress").
 *
 * Format: { "version": 1, cards, sessions, lines, learned, explored, ingested } (see progress.types.ts).
 * `explored` (2026-12-17) is optional: older copies read as {}.
 * Unknown versions or corrupt data are treated as missing, never thrown.
 * Migration: when the key is missing, progress is rebuilt once from the stored session results
 * ("cot.training.results", newest 20 sessions), so training done before Phase 7 counts.
 * Partitioned (storage-scope.ts): a signed-in account uses "cot.progress@<userId>".
 */
import { applySessions } from '@/progress/progress.ingest'
import type { ProgressState } from '@/progress/progress.types'
import { EMPTY_PROGRESS, PROGRESS_VERSION } from '@/progress/progress.types'
import { loadSessionResults } from './session-results'
import { scopedKey, storageScope } from './storage-scope'

export const PROGRESS_KEY = 'cot.progress'

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

function parse(raw: string): ProgressState | null {
  try {
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value) || value.version !== PROGRESS_VERSION) return null
    if (!isRecord(value.cards) || !Array.isArray(value.sessions) || !isRecord(value.lines) || !Array.isArray(value.ingested)) return null
    return {
      version: PROGRESS_VERSION,
      cards: value.cards as ProgressState['cards'],
      sessions: value.sessions as ProgressState['sessions'],
      lines: value.lines as ProgressState['lines'],
      learned: isRecord(value.learned) ? (value.learned as ProgressState['learned']) : {},
      explored: isRecord(value.explored) ? (value.explored as ProgressState['explored']) : {},
      ingested: value.ingested.filter((id): id is string => typeof id === 'string'),
    }
  } catch {
    return null
  }
}

/** Loads progress; migrates from the session history when nothing is stored yet. */
export function loadProgress(scope: string | null = storageScope()): ProgressState {
  const store = storage()
  if (store === null) return EMPTY_PROGRESS
  const raw = store.getItem(scopedKey(PROGRESS_KEY, scope))
  if (raw !== null) {
    const parsed = parse(raw)
    if (parsed !== null) return parsed
  }
  const migrated = applySessions(EMPTY_PROGRESS, loadSessionResults(scope))
  if (migrated.ingested.length > 0) saveProgress(migrated, scope)
  return migrated
}

/** Returns false when storage is unavailable or full. */
export function saveProgress(state: ProgressState, scope: string | null = storageScope()): boolean {
  const store = storage()
  if (store === null) return false
  try {
    store.setItem(scopedKey(PROGRESS_KEY, scope), JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
