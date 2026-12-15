/**
 * Puzzle results on this device (key cot.puzzles, version 1, per account like the other local
 * data). "solved": found without help or mistakes; "failed": a wrong move, a hint or the solution.
 * The first result of a puzzle is kept; a later clean solve upgrades it to "solved".
 */
import { createStore } from 'zustand/vanilla'
import { useStore } from 'zustand'
import { onStorageScopeChange, scopedKey } from '@/storage/storage-scope'

export const PUZZLES_KEY = 'cot.puzzles'
const VERSION = 1

export type PuzzleResult = 'solved' | 'failed'

interface Stored {
  readonly version: number
  readonly results: Record<string, PuzzleResult>
}

export interface PuzzleProgressState {
  readonly results: Readonly<Record<string, PuzzleResult>>
  record: (id: string, result: PuzzleResult) => void
  reset: () => void
  reload: () => void
}

function read(): Record<string, PuzzleResult> {
  try {
    const raw = localStorage.getItem(scopedKey(PUZZLES_KEY))
    if (raw === null) return {}
    const parsed = JSON.parse(raw) as Partial<Stored>
    if (parsed.version !== VERSION || typeof parsed.results !== 'object' || parsed.results === null) return {}
    const results: Record<string, PuzzleResult> = {}
    for (const [id, value] of Object.entries(parsed.results)) if (value === 'solved' || value === 'failed') results[id] = value
    return results
  } catch {
    return {}
  }
}

function write(results: Record<string, PuzzleResult>): void {
  try {
    localStorage.setItem(scopedKey(PUZZLES_KEY), JSON.stringify({ version: VERSION, results } satisfies Stored))
  } catch {
    // Storage full or blocked: the result stays for this visit only.
  }
}

export const puzzleProgress = createStore<PuzzleProgressState>()((set, get) => ({
  results: read(),
  record: (id, result) => {
    const previous = get().results[id]
    if (previous === 'solved' || previous === result) return
    const results = { ...get().results, [id]: result }
    write(results)
    set({ results })
  },
  reset: () => {
    write({})
    set({ results: {} })
  },
  reload: () => set({ results: read() }),
}))

onStorageScopeChange(() => puzzleProgress.getState().reload())

export function usePuzzleProgress<T>(selector: (state: PuzzleProgressState) => T): T {
  return useStore(puzzleProgress, selector)
}
