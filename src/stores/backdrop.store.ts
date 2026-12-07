import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'

const KEY = 'cot.backdrop'

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

interface BackdropState {
  enabled: boolean
  toggle: () => void
}

/** Animated chess background on/off. Own key, so no other persisted store changes shape. */
export const backdropStore = createStore<BackdropState>()((set, get) => ({
  enabled: typeof window === 'undefined' ? true : read(),
  toggle: () => {
    const enabled = !get().enabled
    try {
      window.localStorage.setItem(KEY, enabled ? 'on' : 'off')
    } catch {
      // Storage can be unavailable (private mode); the choice still applies for this visit.
    }
    set({ enabled })
  },
}))

export function useBackdropStore<T>(selector: (state: BackdropState) => T): T {
  return useStore(backdropStore, selector)
}
