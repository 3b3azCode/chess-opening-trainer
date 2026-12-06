/**
 * Minimal versioned local storage of finished training sessions (localStorage key
 * "cot.training.results"). Bounded: the newest MAX_RESULTS sessions are kept.
 *
 * Format: { "version": 1, "results": SessionResult[] } (newest first).
 * Unknown versions or corrupt data are ignored (treated as empty), never thrown.
 * Session history is kept separate from long-term mastery (Phase 7 builds on it).
 */
import { SESSION_RESULT_VERSION } from '@/training/session-summary.service'
import type { SessionResult } from '@/training/session-summary.service'

export const SESSION_RESULTS_KEY = 'cot.training.results'
export const SESSION_STORE_VERSION = 1
export const MAX_RESULTS = 20

interface StoredFile {
  readonly version: typeof SESSION_STORE_VERSION
  readonly results: readonly SessionResult[]
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function loadSessionResults(): readonly SessionResult[] {
  const store = storage()
  if (store === null) return []
  try {
    const raw = store.getItem(SESSION_RESULTS_KEY)
    if (raw === null) return []
    const parsed = JSON.parse(raw) as Partial<StoredFile>
    if (parsed.version !== SESSION_STORE_VERSION || !Array.isArray(parsed.results)) return []
    return parsed.results.filter((result) => result?.version === SESSION_RESULT_VERSION && typeof result.id === 'string')
  } catch {
    return []
  }
}

/** Inserts or replaces a result (by id); returns false when storage is unavailable or full. */
export function saveSessionResult(result: SessionResult): boolean {
  const store = storage()
  if (store === null) return false
  const results = [result, ...loadSessionResults().filter((existing) => existing.id !== result.id)].slice(0, MAX_RESULTS)
  try {
    store.setItem(SESSION_RESULTS_KEY, JSON.stringify({ version: SESSION_STORE_VERSION, results } satisfies StoredFile))
    return true
  } catch {
    return false
  }
}

export function getSessionResult(id: string): SessionResult | null {
  return loadSessionResults().find((result) => result.id === id) ?? null
}

export function clearSessionResults(): void {
  storage()?.removeItem(SESSION_RESULTS_KEY)
}
