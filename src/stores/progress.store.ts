/**
 * Shared long-term progress (Phase 7). Loaded from "cot.progress" (see storage/progress-storage.ts);
 * every change is written back at once. Other tabs' changes are picked up via the storage event.
 */
import { create } from 'zustand'
import { applySession, recordLessonLine } from '@/progress/progress.ingest'
import type { ProgressState } from '@/progress/progress.types'
import { EMPTY_PROGRESS } from '@/progress/progress.types'
import { PROGRESS_KEY, loadProgress, saveProgress } from '@/storage/progress-storage'
import { onStorageScopeChange, scopedKey } from '@/storage/storage-scope'
import type { SessionResult } from '@/training/session-summary.service'

export interface ProgressStore {
  readonly progress: ProgressState
  /** Applies a finished practice / drill / review session (idempotent per session id). */
  readonly recordSession: (result: SessionResult) => void
  /** Marks Learn lines studied to their end. */
  readonly recordLesson: (openingId: string, lineIds: readonly string[], now?: number) => void
  readonly reload: () => void
  /** Replaces the state with merged account data from the sync engine (not a local change). */
  readonly applyRemote: (next: ProgressState) => void
  /**
   * Deletes all long-term progress. An empty state is stored (not removed) so the session
   * history is not migrated back in on the next load.
   */
  readonly reset: () => void
}

export const useProgressStore = create<ProgressStore>()((set, get) => {
  const commit = (next: ProgressState): void => {
    if (next === get().progress) return
    saveProgress(next)
    set({ progress: next })
  }
  return {
    progress: loadProgress(),
    recordSession: (result) => commit(applySession(get().progress, result)),
    recordLesson: (openingId, lineIds, now = Date.now()) => {
      if (lineIds.length === 0) return
      commit(lineIds.reduce((state, lineId) => recordLessonLine(state, openingId, lineId, now), get().progress))
    },
    reload: () => set({ progress: loadProgress() }),
    applyRemote: (next) => commit(next),
    reset: () => {
      saveProgress(EMPTY_PROGRESS)
      set({ progress: EMPTY_PROGRESS })
    },
  }
})

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === scopedKey(PROGRESS_KEY)) useProgressStore.getState().reload()
  })
  // Sign-in / sign-out / account switch: show that account's partition.
  onStorageScopeChange(() => useProgressStore.getState().reload())
}
