/**
 * Daily activity of the current partition (localStorage "cot.activity", see progress/activity-log.ts).
 * Written at once on every action; other tabs are followed through the storage event.
 */
import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { dayKey } from '@/progress/activity'
import type { ActivityKind, ActivityLog, DayStreak } from '@/progress/activity-log'
import { EMPTY_ACTIVITY, addActivity, dayStreak, parseActivity } from '@/progress/activity-log'
import { onStorageScopeChange, scopedKey, storageScope } from '@/storage/storage-scope'
import { useProgressStore } from '@/stores/progress.store'

export const ACTIVITY_KEY = 'cot.activity'

function load(): ActivityLog {
  try {
    return parseActivity(window.localStorage.getItem(scopedKey(ACTIVITY_KEY)))
  } catch {
    return EMPTY_ACTIVITY
  }
}

function save(log: ActivityLog): void {
  try {
    window.localStorage.setItem(scopedKey(ACTIVITY_KEY), JSON.stringify(log))
  } catch {
    // Storage blocked or full: the flame still shows until the page is closed.
  }
}

export interface ActivityStore {
  readonly log: ActivityLog
  /** Counts the first actions of a day seen by this page: each one lights the flame. */
  readonly lit: number
  readonly record: (kind: ActivityKind, now?: number) => void
  readonly reload: () => void
}

export const useActivityStore = create<ActivityStore>()((set) => ({
  log: load(),
  lit: 0,
  record: (kind, now = Date.now()) => {
    // Re-read first: another tab may have counted something since.
    const stored = load()
    const base = stored === EMPTY_ACTIVITY ? useActivityStore.getState().log : stored
    const first = !dayStreak(base, useProgressStore.getState().progress.sessions, now).activeToday
    const log = addActivity(base, kind, now)
    save(log)
    set((state) => ({ log, lit: first ? state.lit + 1 : state.lit }))
  },
  reload: () => set({ log: load() }),
}))

const counted = new WeakSet<object>()

/** Counts one action per `subject` (a game, a review), however often its page is opened. */
export function recordOnce(subject: object, kind: ActivityKind): void {
  if (counted.has(subject)) return
  counted.add(subject)
  useActivityStore.getState().record(kind)
}

/** Part of deleting the training progress (the streak belongs to it). */
export function clearActivity(scope: string | null = storageScope()): void {
  try {
    window.localStorage.removeItem(scopedKey(ACTIVITY_KEY, scope))
  } catch {
    // Storage blocked: nothing was stored.
  }
  if (scope === storageScope()) useActivityStore.setState({ log: EMPTY_ACTIVITY })
}

/** The streak as of now; follows midnight while the page stays open. */
export function useDayStreak(): DayStreak {
  const log = useActivityStore((state) => state.log)
  const sessions = useProgressStore((state) => state.progress.sessions)
  const [today, setToday] = useState(() => dayKey(Date.now()))
  useEffect(() => {
    const check = (): void => setToday(dayKey(Date.now()))
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  // An action can be the first thing after midnight, before the timer notices the new day.
  return useMemo(() => dayStreak(log, sessions, Math.max(Date.now(), new Date(`${today}T00:00:00`).getTime())), [log, sessions, today])
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === scopedKey(ACTIVITY_KEY)) useActivityStore.getState().reload()
  })
  onStorageScopeChange(() => useActivityStore.getState().reload())
}
