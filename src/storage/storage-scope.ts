/**
 * Local data partitions (Phase 7.5.4 session isolation). Guest data lives under the plain keys
 * ("cot.progress", "cot.training.results"); a signed-in account reads and writes its own copy
 * under "<key>@<userId>". Switching account switches partition, so one account never sees or
 * writes another's (or the guest's) training on a shared browser.
 *
 * Device preferences (theme, language, sound, layout) are not partitioned.
 */
import { useSyncExternalStore } from 'react'

let scope: string | null = null
const listeners = new Set<() => void>()

/** null = guest. */
export function storageScope(): string | null {
  return scope
}

export function setStorageScope(userId: string | null): void {
  if (userId === scope) return
  scope = userId
  for (const listener of listeners) listener()
}

export function onStorageScopeChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function scopedKey(base: string, of: string | null = scope): string {
  return of === null ? base : `${base}@${of}`
}

export function useStorageScope(): string | null {
  return useSyncExternalStore(onStorageScopeChange, storageScope, storageScope)
}
