/**
 * Puzzle results on this device (key cot.puzzles, per account like the other local data), synced
 * to the account by the sync store (puzzles-sync.ts, table puzzle_results).
 *
 * Per puzzle: the outcome and time of the FIRST attempt (kept for good: the order of first attempts
 * is what a "solved without a mistake in a row" streak is computed from) and the first time it was
 * solved cleanly. "solved" means found without help or mistakes; "failed" a wrong move, a hint or
 * the solution. A later clean solve upgrades a failed puzzle to solved.
 *
 * Version 1 kept only the outcome; it is read as version 2 with unknown times (0).
 */
import { createStore } from 'zustand/vanilla'
import { useStore } from 'zustand'
import { onStorageScopeChange, scopedKey } from '@/storage/storage-scope'

export const PUZZLES_KEY = 'cot.puzzles'
const VERSION = 2

export type PuzzleResult = 'solved' | 'failed'

export interface PuzzleRecord {
  /** Outcome of the first attempt. */
  readonly first: PuzzleResult
  /** Time of the first attempt, ms since epoch (0 when unknown: data from version 1). */
  readonly at: number
  /** First clean solve, ms since epoch; null while never solved cleanly. */
  readonly solvedAt: number | null
}

export type PuzzleRecords = Readonly<Record<string, PuzzleRecord>>

interface Stored {
  readonly version: number
  readonly records?: Record<string, PuzzleRecord>
  /** Version 1. */
  readonly results?: Record<string, PuzzleResult>
}

export interface PuzzleProgressState {
  readonly records: PuzzleRecords
  /** Solved when ever solved cleanly, otherwise failed (what the page shows). */
  readonly results: Readonly<Record<string, PuzzleResult>>
  record: (id: string, result: PuzzleResult, at?: number) => void
  /** Replaces the records with a merged copy from the account (not a local change). */
  applyRemote: (records: PuzzleRecords) => void
  reset: () => void
  reload: () => void
}

const isResult = (value: unknown): value is PuzzleResult => value === 'solved' || value === 'failed'

export function isPuzzleRecord(value: unknown): value is PuzzleRecord {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Partial<PuzzleRecord>
  return (
    isResult(record.first) &&
    typeof record.at === 'number' &&
    Number.isFinite(record.at) &&
    record.at >= 0 &&
    (record.solvedAt === null || (typeof record.solvedAt === 'number' && Number.isFinite(record.solvedAt))) &&
    (record.first === 'failed' || record.solvedAt !== null)
  )
}

function read(): Record<string, PuzzleRecord> {
  try {
    const raw = localStorage.getItem(scopedKey(PUZZLES_KEY))
    if (raw === null) return {}
    const parsed = JSON.parse(raw) as Partial<Stored>
    const records: Record<string, PuzzleRecord> = {}
    if (parsed.version === 1 && typeof parsed.results === 'object' && parsed.results !== null) {
      for (const [id, value] of Object.entries(parsed.results)) {
        if (isResult(value)) records[id] = { first: value, at: 0, solvedAt: value === 'solved' ? 0 : null }
      }
      return records
    }
    if (parsed.version !== VERSION || typeof parsed.records !== 'object' || parsed.records === null) return {}
    for (const [id, value] of Object.entries(parsed.records)) if (isPuzzleRecord(value)) records[id] = value
    return records
  } catch {
    return {}
  }
}

function write(records: PuzzleRecords): void {
  try {
    localStorage.setItem(scopedKey(PUZZLES_KEY), JSON.stringify({ version: VERSION, records } satisfies Stored))
  } catch {
    // Storage full or blocked: the result stays for this visit only.
  }
}

export function resultsOf(records: PuzzleRecords): Record<string, PuzzleResult> {
  const results: Record<string, PuzzleResult> = {}
  for (const [id, record] of Object.entries(records)) results[id] = record.solvedAt !== null ? 'solved' : 'failed'
  return results
}

const stateOf = (records: PuzzleRecords) => ({ records, results: resultsOf(records) })

export const puzzleProgress = createStore<PuzzleProgressState>()((set, get) => ({
  ...stateOf(read()),
  record: (id, result, at = Date.now()) => {
    const previous = get().records[id]
    let next: PuzzleRecord
    if (previous === undefined) next = { first: result, at, solvedAt: result === 'solved' ? at : null }
    else if (result === 'solved' && previous.solvedAt === null) next = { ...previous, solvedAt: at }
    else return
    const records = { ...get().records, [id]: next }
    write(records)
    set(stateOf(records))
  },
  applyRemote: (records) => {
    write(records)
    set(stateOf(records))
  },
  reset: () => {
    write({})
    set(stateOf({}))
  },
  reload: () => set(stateOf(read())),
}))

onStorageScopeChange(() => puzzleProgress.getState().reload())

export function usePuzzleProgress<T>(selector: (state: PuzzleProgressState) => T): T {
  return useStore(puzzleProgress, selector)
}
