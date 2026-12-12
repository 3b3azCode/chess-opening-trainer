/**
 * One-time startup splash: shown only on the very first load of the site in this browser.
 * The flag lives in localStorage, so reloads, new tabs, tab switches and route changes never show
 * it again. Storage errors (private mode, blocked storage) mean "do not show": the splash is never
 * worth risking a replay on every load.
 */
export const SPLASH_KEY = 'cot.splash.seen'

/** Timeline (ms). The CSS keyframes in index.css (`.splash-*`) use the same moments. */
export const SPLASH_TIMING = {
  /** Splash starts its exit (scale + fade) into the app, after a short hold on the final expression. */
  exitAt: 2000,
  /** Splash is removed (total about 2.45s). */
  doneAt: 2450,
  /** Reduced motion: the final character is shown briefly, then a plain fade. */
  reducedExitAt: 700,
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

let playing = false
const waiting = new Set<() => void>()

/** Called by StartupSplash only: the splash is on screen / has left it. */
export function setSplashPlaying(value: boolean): void {
  playing = value
  if (value) return
  const callbacks = [...waiting]
  waiting.clear()
  for (const callback of callbacks) callback()
}

/**
 * Runs `callback` once no splash is on screen (at once when none is playing) and returns a cancel
 * function. For work that blocks the page for long: it would freeze the rook in mid-jump.
 */
export function afterSplash(callback: () => void): () => void {
  if (!playing) {
    callback()
    return () => undefined
  }
  waiting.add(callback)
  return () => void waiting.delete(callback)
}
