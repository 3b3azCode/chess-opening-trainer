/**
 * Versioned local storage of long-term progress (localStorage key "cot.progress").
 *
 * Format: { "version": 1, cards, sessions, lines, learned, ingested } (see progress.types.ts).
 * Unknown versions or corrupt data are treated as missing, never thrown.
 * Migration: when the key is missing, progress is rebuilt once from the stored session results
 * ("cot.training.results", newest 20 sessions), so training done before Phase 7 counts.
 */
import { applySessions } from '@/progress/progress.ingest'
import type { ProgressState } from '@/progress/progress.types'
import { EMPTY_PROGRESS, PROGRESS_VERSION } from '@/progress/progress.types'
import { loadSessionResults } from './session-results'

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
      ingested: value.ingested.filter((id): id is string => typeof id === 'string'),
    }
  } catch {
    return null
  }
}

/** Loads progress; migrates from the session history when nothing is stored yet. */
export function loadProgress(): ProgressState {
  const store = storage()
  if (store === null) return EMPTY_PROGRESS
  const raw = store.getItem(PROGRESS_KEY)
  if (raw !== null) {
    const parsed = parse(raw)
    if (parsed !== null) return parsed
  }
  const migrated = applySessions(EMPTY_PROGRESS, loadSessionResults())
  if (migrated.ingested.length > 0) saveProgress(migrated)
  return migrated
}

/** Returns false when storage is unavailable or full. */
export function saveProgress(state: ProgressState): boolean {
  const store = storage()
  if (store === null) return false
  try {
    store.setItem(PROGRESS_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function clearProgress(): void {
  storage()?.removeItem(PROGRESS_KEY)
}
