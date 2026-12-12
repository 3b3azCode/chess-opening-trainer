/**
 * Records the signed-in account's daily usage ("cot.usage@<userId>") and uploads it. Guests are never
 * recorded. Independent of the training sync: a failure here (offline, or a database without the
 * Phase 10.2 migration) is silent, keeps the numbers and never affects anything else.
 */
import type { UsageKind, UsageLog } from '@/cloud/usage'
import { addUsage, addVisit, confirmRows, newUsageLog, parseUsage, unsentRows } from '@/cloud/usage'
import { scopedKey, storageScope } from '@/storage/storage-scope'
import { cloudData, useAuthStore } from '@/stores/auth.store'

export const USAGE_KEY = 'cot.usage'
export const USAGE_DELAY_MS = 3000
const RETRY_MS = 5 * 60_000

function read(userId: string): UsageLog {
  try {
    return parseUsage(window.localStorage.getItem(scopedKey(USAGE_KEY, userId))) ?? newUsageLog(crypto.randomUUID())
  } catch {
    return newUsageLog(crypto.randomUUID())
  }
}

function write(userId: string, log: UsageLog): void {
  try {
    window.localStorage.setItem(scopedKey(USAGE_KEY, userId), JSON.stringify(log))
  } catch {
    // Storage blocked or full: this usage is not counted.
  }
}

let timer: ReturnType<typeof setTimeout> | null = null
let uploading = false

function schedule(delay: number): void {
  if (timer !== null) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    void upload()
  }, delay)
}

async function upload(): Promise<void> {
  const userId = storageScope()
  const port = cloudData()
  if (userId === null || port === null || uploading) return
  const rows = unsentRows(read(userId))
  if (rows.length === 0) return
  uploading = true
  try {
    const result = await port.pushUsage(userId, rows)
    if (result.ok) {
      const log = confirmRows(read(userId), rows, Date.now())
      write(userId, log)
      if (storageScope() === userId && unsentRows(log).length > 0) schedule(USAGE_DELAY_MS)
    } else if (result.error === 'network') {
      schedule(RETRY_MS)
    }
  } finally {
    uploading = false
  }
}

export function recordUsage(kind: Exclude<UsageKind, 'visits'>): void {
  const userId = storageScope()
  if (userId === null) return
  write(userId, addUsage(read(userId), kind, Date.now()))
  schedule(USAGE_DELAY_MS)
}

const counted = new WeakSet<object>()

/** Counts one action per `subject` (a game, a review, a session), however often its page is opened. */
export function recordUsageOnce(subject: object, kind: Exclude<UsageKind, 'visits'>): void {
  if (counted.has(subject)) return
  counted.add(subject)
  recordUsage(kind)
}

function visit(): void {
  const userId = storageScope()
  if (userId === null || document.visibilityState === 'hidden') return
  const log = read(userId)
  const next = addVisit(log, Date.now())
  if (next !== log) write(userId, next)
  // Also sends what an earlier visit could not.
  schedule(USAGE_DELAY_MS)
}

/** Starts counting visits for the page (App). Returns the cleanup. */
export function initUsage(): () => void {
  let last: string | null = null
  const follow = (): void => {
    const { status, user } = useAuthStore.getState()
    const userId = status === 'signed-in' ? (user?.id ?? null) : null
    if (userId === last) return
    last = userId
    if (userId !== null) visit()
  }
  follow()
  const stop = useAuthStore.subscribe(follow)
  document.addEventListener('visibilitychange', visit)
  window.addEventListener('online', visit)
  return () => {
    stop()
    document.removeEventListener('visibilitychange', visit)
    window.removeEventListener('online', visit)
    if (timer !== null) clearTimeout(timer)
    timer = null
  }
}
