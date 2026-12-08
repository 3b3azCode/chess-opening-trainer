/**
 * One-time startup splash: shown only on the very first load of the site in this browser.
 * The flag lives in localStorage, so reloads, new tabs, tab switches and route changes never show
 * it again. Storage errors (private mode, blocked storage) mean "do not show": the splash is never
 * worth risking a replay on every load.
 */
export const SPLASH_KEY = 'cot.splash.seen'

/** Timeline (ms). The CSS keyframes in index.css (`.splash-*`) use the same moments. */
export const SPLASH_TIMING = {
  /** Splash starts fading into the app. */
  exitAt: 2300,
  /** Splash is removed. */
  doneAt: 2800,
  /** Reduced motion: the final logo is shown briefly, then a plain fade. */
  reducedExitAt: 700,
  reducedDoneAt: 1000,
} as const

type Store = Pick<Storage, 'getItem' | 'setItem'>

export function shouldShowSplash(storage: Store | null): boolean {
  if (storage === null) return false
  try {
    return storage.getItem(SPLASH_KEY) === null
  } catch {
    return false
  }
}

export function markSplashSeen(storage: Store | null): void {
  try {
    storage?.setItem(SPLASH_KEY, '1')
  } catch {
    // Without storage the splash simply may show again next time.
  }
}

export function browserLocalStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}
