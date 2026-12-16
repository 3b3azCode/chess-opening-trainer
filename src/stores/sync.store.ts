/**
 * Cross-device sync of the signed-in account (Phase 7.5.4; reviewed games, analysis cache and
 * variations since 7.5.5; puzzle results since 2026-12-17).
 *
 * - Runs only while signed in, on the account's own local partition (storage-scope.ts).
 * - Offline first: training always writes locally first. The outbox ("cot.sync.outbox@<userId>")
 *   remembers that there are unsynced changes, also across reloads; a round is a pull + merge +
 *   push of the whole difference (sync.ts), so nothing depends on the outbox being complete.
 * - Triggers: sign-in, a local change (debounced), coming back online, returning to the tab,
 *   and every few minutes. Failures retry with a growing delay. One round at a time.
 */
import { create } from 'zustand'
import type { AuthErrorCode, AuthResult, DataPort } from '@/cloud/auth.port'
import { authFail, authOk } from '@/cloud/auth.port'
import { keysEmpty, planGamesSync, recordsEmpty } from '@/cloud/games-sync'
import type { ReviewRecords } from '@/review/review.storage'
import { reviewStorage, reviewStore } from '@/review/review.store'
import { planIsEmpty } from '@/cloud/migration'
import { planPuzzleSync } from '@/cloud/puzzles-sync'
import { puzzleProgress } from '@/puzzles/puzzle.progress'
import { dropProgressBefore, hasKeys, mergeSettings, pullProgress, pushPlan } from '@/cloud/sync'
import type { ProgressState } from '@/progress/progress.types'
import { EMPTY_PROGRESS } from '@/progress/progress.types'
import { saveProgress } from '@/storage/progress-storage'
import { clearSessionResults } from '@/storage/session-results'
import { scopedKey, storageScope } from '@/storage/storage-scope'
import { cloudData, useAuthStore } from '@/stores/auth.store'
import { useProgressStore } from '@/stores/progress.store'
import { applySettings, readSettings, readStamps, watchSettings, writeStamps } from '@/stores/settings-stamps'

export const OUTBOX_KEY = 'cot.sync.outbox'
/** Time of the last account progress reset this device has applied. */
export const RESET_KEY = 'cot.progress.reset'
export const DEBOUNCE_MS = 1500
export const PERIODIC_MS = 5 * 60_000
const RETRY_MS = [5_000, 30_000, 120_000, 300_000] as const

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'pending' | 'offline' | 'error'

interface Outbox {
  /** Session ids recorded on this device and not yet confirmed on the server. */
  readonly sessions: readonly string[]
  /** Local change counter, and the value it had at the start of the last successful round. */
  readonly rev: number
  readonly syncedRev: number
  readonly lastSyncedAt: number | null
}

const EMPTY_OUTBOX: Outbox = { sessions: [], rev: 0, syncedRev: 0, lastSyncedAt: null }
const isPending = (outbox: Outbox): boolean => outbox.sessions.length > 0 || outbox.rev > outbox.syncedRev

export interface SyncState {
  readonly status: SyncStatus
  readonly userId: string | null
  readonly lastSyncedAt: number | null
  /** Sessions waiting to be uploaded. */
  readonly pendingSessions: number
  readonly error: AuthErrorCode | null
}

function readOutbox(userId: string): Outbox {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(scopedKey(OUTBOX_KEY, userId)) ?? 'null') as Partial<Outbox> | null
    if (parsed === null) return EMPTY_OUTBOX
    return {
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.filter((id): id is string => typeof id === 'string') : [],
      rev: typeof parsed.rev === 'number' ? parsed.rev : 0,
      syncedRev: typeof parsed.syncedRev === 'number' ? parsed.syncedRev : 0,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
    }
  } catch {
    return EMPTY_OUTBOX
  }
}

function writeOutbox(userId: string, outbox: Outbox): void {
  try {
    window.localStorage.setItem(scopedKey(OUTBOX_KEY, userId), JSON.stringify(outbox))
  } catch {
    // Storage full: the next round still uploads the whole difference.
  }
}

function readResetAt(userId: string): number {
  try {
    const value = Number(window.localStorage.getItem(scopedKey(RESET_KEY, userId)) ?? '0')
    return Number.isFinite(value) ? value : 0
  } catch {
    return 0
  }
}

function writeResetAt(userId: string, at: number): void {
  try {
    window.localStorage.setItem(scopedKey(RESET_KEY, userId), String(at))
  } catch {
    // Storage full: the reset is applied again next round, which changes nothing.
  }
}

const OFF: SyncState = { status: 'off', userId: null, lastSyncedAt: null, pendingSessions: 0, error: null }

export const useSyncStore = create<SyncState>()(() => OFF)

// ------------------------------------------------------------------------------------------------
// Engine (module state: one engine per page).
// ------------------------------------------------------------------------------------------------
let data: DataPort | null = null
let running: Promise<void> | null = null
let again = false
let timer: ReturnType<typeof setTimeout> | null = null
let failures = 0
let applyingRemote = false

function publish(userId: string, patch: Partial<SyncState>): void {
  if (useSyncStore.getState().userId !== userId) return
  const outbox = readOutbox(userId)
  const pending = isPending(outbox)
  const base: Partial<SyncState> = { lastSyncedAt: outbox.lastSyncedAt, pendingSessions: outbox.sessions.length }
  const next = { ...base, ...patch }
  if (next.status === 'synced' && pending) next.status = 'pending'
  useSyncStore.setState(next)
}

function schedule(delay: number): void {
  if (useSyncStore.getState().userId === null) return
  if (timer !== null) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    void syncNow()
  }, delay)
}

/** Reviewed games, the versioned analysis cache and variations (games-sync.ts). */
async function syncGames(userId: string, port: DataPort, active: () => boolean): Promise<AuthResult<null>> {
  const storage = reviewStorage.of(userId)
  let local: ReviewRecords
  try {
    local = await storage.exportRecords()
  } catch {
    // No local review storage (private mode): nothing to merge into.
    return authOk(null)
  }
  const index = await port.fetchGameIndex(userId)
  if (!index.ok) return index
  const plan = planGamesSync(local, index.value)
  if (!keysEmpty(plan.pull)) {
    const fetched = await port.fetchGameRecords(userId, plan.pull)
    if (!fetched.ok) return fetched
    if (!active()) return authOk(null)
    await storage.importRecords(fetched.value).catch(() => undefined)
    void reviewStore.getState().refreshSaved()
  }
  if (!recordsEmpty(plan.push)) {
    const pushed = await port.pushGameRecords(userId, plan.push)
    if (!pushed.ok) return pushed
  }
  return authOk(null)
}

/** Puzzle results: the earlier first attempt and the earliest clean solve win (puzzles-sync.ts). */
async function syncPuzzles(userId: string, port: DataPort, active: () => boolean): Promise<AuthResult<null>> {
  const remote = await port.fetchPuzzleResults(userId)
  if (!remote.ok) return remote
  // The server has no puzzle table yet: keep the results on this device until it has.
  if (remote.value === null || !active()) return authOk(null)
  const local = puzzleProgress.getState().records
  const plan = planPuzzleSync(local, remote.value)
  if (plan.merged !== local) {
    applyingRemote = true
    try {
      puzzleProgress.getState().applyRemote(plan.merged)
    } finally {
      applyingRemote = false
    }
  }
  if (plan.push.length > 0) {
    const pushed = await port.pushPuzzleResults(userId, plan.push)
    if (!pushed.ok) return pushed
  }
  return authOk(null)
}

async function round(userId: string, port: DataPort): Promise<void> {
  const active = (): boolean => useSyncStore.getState().userId === userId && storageScope() === userId
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    publish(userId, { status: 'offline', error: 'network' })
    return
  }
  publish(userId, { status: 'syncing', error: null })
  const outboxAtStart = readOutbox(userId)

  const fail = (error: AuthErrorCode): void => {
    failures += 1
    publish(userId, { status: error === 'network' ? 'offline' : 'error', error })
    schedule(RETRY_MS[Math.min(failures, RETRY_MS.length) - 1] ?? 300_000)
  }

  const remote = await port.fetchRemote(userId)
  if (!remote.ok) return fail(remote.error)
  if (!active()) return

  // The account was reset on another device: drop what this one trained before that, once. It has
  // to happen before the push, or the old progress would be uploaded again.
  const current = useProgressStore.getState().progress
  const resetAt = remote.value.progressResetAt ?? 0
  const resetHere = resetAt > readResetAt(userId)
  const local = resetHere ? dropProgressBefore(current, resetAt) : current

  // Pull: merge the account into this device's copy.
  const merged = pullProgress(local, remote.value)
  if (merged !== current) {
    applyingRemote = true
    try {
      useProgressStore.getState().applyRemote(merged)
    } finally {
      applyingRemote = false
    }
  }
  if (resetHere) {
    clearSessionResults(userId)
    writeResetAt(userId, resetAt)
  }

  // Push: what this device has and the account lacks.
  const plan = pushPlan(merged, remote.value)
  if (!planIsEmpty(plan)) {
    const uploaded = await port.upload(userId, plan)
    if (!uploaded.ok) return fail(uploaded.error)
  }

  // Settings: newest change per field.
  const settings = mergeSettings(readSettings(), readStamps(), remote.value.settings, remote.value.settingsStamps)
  if (!active()) return
  if (hasKeys(settings.apply)) applySettings(settings.apply)
  writeStamps(settings.stamps)
  if (hasKeys(settings.push)) {
    const pushed = await port.pushSettings(userId, settings.push, settings.pushStamps)
    if (!pushed.ok) return fail(pushed.error)
  }

  const games = await syncGames(userId, port, active)
  if (!games.ok) return fail(games.error)

  const puzzles = await syncPuzzles(userId, port, active)
  if (!puzzles.ok) return fail(puzzles.error)

  failures = 0
  // Only what was in the outbox when the round started is confirmed; later changes stay pending.
  const now = readOutbox(userId)
  const confirmed = new Set(outboxAtStart.sessions)
  const later = now.sessions.filter((id) => !confirmed.has(id))
  writeOutbox(userId, { sessions: later, rev: now.rev, syncedRev: outboxAtStart.rev, lastSyncedAt: Date.now() })
  publish(userId, { status: 'synced', error: null })
  if (now.rev > outboxAtStart.rev) again = true
}

/** Runs a sync round now (or right after the current one). Resolves when it has finished. */
export async function syncNow(): Promise<void> {
  const userId = useSyncStore.getState().userId
  if (userId === null || data === null) return
  if (running !== null) {
    again = true
    return running
  }
  const port = data
  running = (async () => {
    try {
      do {
        again = false
        await round(userId, port)
      } while (again && useSyncStore.getState().userId === userId)
    } finally {
      running = null
    }
  })()
  return running
}

/**
 * Deletes the training progress for good: for a guest on this device; for an account on the server
 * first and then here, and other devices follow on their next sync. When the server part fails
 * (offline, for example) nothing is deleted here.
 */
export async function resetProgress(): Promise<AuthResult<null>> {
  const userId = useSyncStore.getState().userId
  const port = data
  if (userId === null || port === null) {
    if (storageScope() !== null) return authFail('session-missing')
    useProgressStore.getState().reset()
    return authOk(null)
  }
  // Never next to a sync round, which could upload the progress again.
  while (running !== null) await running
  // The account may have changed while waiting: never reset another one.
  if (useSyncStore.getState().userId !== userId) return authFail('session-missing')
  let outcome: AuthResult<null> = authFail('unknown')
  running = (async () => {
    try {
      const at = Date.now()
      outcome = await port.resetProgress(userId, at)
      if (!outcome.ok) return
      writeResetAt(userId, at)
      writeOutbox(userId, { ...readOutbox(userId), sessions: [] })
      // By account, not by what is on screen: the user may have signed out meanwhile.
      clearSessionResults(userId)
      saveProgress(EMPTY_PROGRESS, userId)
      applyingRemote = true
      try {
        useProgressStore.getState().reload()
      } finally {
        applyingRemote = false
      }
    } finally {
      running = null
    }
  })()
  await running
  void syncNow()
  return outcome
}

function onProgressChange(next: ProgressState, previous: ProgressState): void {
  const userId = useSyncStore.getState().userId
  if (userId === null || applyingRemote || storageScope() !== userId || next === previous) return
  const known = new Set(previous.sessions.map((session) => session.id))
  const added = next.sessions.filter((session) => !known.has(session.id)).map((session) => session.id)
  const outbox = readOutbox(userId)
  writeOutbox(userId, { ...outbox, sessions: [...new Set([...outbox.sessions, ...added])], rev: outbox.rev + 1 })
  publish(userId, { status: 'pending' })
  schedule(DEBOUNCE_MS)
}

/** Settings or review data changed locally. */
function onLocalChange(): void {
  const userId = useSyncStore.getState().userId
  if (userId === null) return
  const outbox = readOutbox(userId)
  writeOutbox(userId, { ...outbox, rev: outbox.rev + 1 })
  publish(userId, { status: 'pending' })
  schedule(DEBOUNCE_MS)
}

function begin(userId: string | null, port: DataPort | null): void {
  if (userId === useSyncStore.getState().userId && port === data) return
  if (timer !== null) clearTimeout(timer)
  timer = null
  failures = 0
  data = port
  if (userId === null || port === null) {
    useSyncStore.setState(OFF)
    return
  }
  useSyncStore.setState({ ...OFF, userId, status: 'pending' })
  publish(userId, { status: 'pending' })
  void syncNow()
}

/**
 * Starts the engine for the page (AppLayout). Follows sign-in / sign-out. Returns the cleanup.
 */
export function initSync(): () => void {
  const follow = (): void => {
    const auth = useAuthStore.getState()
    const userId = auth.status === 'signed-in' ? (auth.user?.id ?? null) : null
    begin(userId, userId === null ? null : cloudData())
  }
  follow()
  const stops = [
    useAuthStore.subscribe(follow),
    useProgressStore.subscribe((state, previous) => onProgressChange(state.progress, previous.progress)),
    watchSettings(onLocalChange),
    reviewStorage.onWrite(() => {
      if (storageScope() === useSyncStore.getState().userId) onLocalChange()
    }),
    puzzleProgress.subscribe((state, previous) => {
      if (!applyingRemote && state.records !== previous.records && storageScope() === useSyncStore.getState().userId) onLocalChange()
    }),
  ]
  const onOnline = (): void => schedule(0)
  const onVisible = (): void => {
    const last = useSyncStore.getState().lastSyncedAt
    if (document.visibilityState === 'visible' && (last === null || Date.now() - last > 30_000)) schedule(0)
  }
  window.addEventListener('online', onOnline)
  document.addEventListener('visibilitychange', onVisible)
  const periodic = setInterval(() => schedule(0), PERIODIC_MS)
  return () => {
    for (const stop of stops) stop()
    window.removeEventListener('online', onOnline)
    document.removeEventListener('visibilitychange', onVisible)
    clearInterval(periodic)
    begin(null, null)
  }
}

/** TEST ONLY */
export function resetSyncForTests(): void {
  begin(null, null)
  running = null
  again = false
}
