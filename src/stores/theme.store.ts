import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'

export type AppTheme = 'dark' | 'light'

const KEY = 'cot.theme'

function read(): AppTheme {
  try {
    return window.localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function applyTheme(theme: AppTheme): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f3f5f8' : '#0f1115')
}

interface ThemeState {
  theme: AppTheme
  setTheme: (theme: AppTheme) => void
  toggle: () => void
}

/** UI appearance (dark / light). Stored under its own key; index.html applies it before first paint. */
export const themeStore = createStore<ThemeState>()((set, get) => ({
  theme: typeof window === 'undefined' ? 'dark' : read(),
  setTheme: (theme) => {
    try {
      window.localStorage.setItem(KEY, theme)
    } catch {
      // Storage may be unavailable (private mode); the theme still applies for this session.
    }
    applyTheme(theme)
    set({ theme })
  },
  toggle: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
}))

export function useThemeStore<T>(selector: (state: ThemeState) => T): T {
  return useStore(themeStore, selector)
}

if (typeof window !== 'undefined') applyTheme(themeStore.getState().theme)
