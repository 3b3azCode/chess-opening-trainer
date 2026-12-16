/**
 * After a new deploy, a page loaded from the previous build still asks for that build's code
 * files, which no longer exist on the server (404). Without help the app stops with a blank
 * screen. On such a failure the page reloads once to pick up the new build. A second failure
 * within a minute does not reload again, so a file that is really missing cannot loop.
 */
const KEY = 'cot.staleBuildReload'
const MIN_INTERVAL_MS = 60_000

/** Reloads the page unless it already did so in the last minute. Returns true when it reloads. */
export function reloadForNewBuild(now: number = Date.now()): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(KEY) ?? '0')
    if (Number.isFinite(last) && now - last < MIN_INTERVAL_MS) return false
    window.sessionStorage.setItem(KEY, String(now))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

/** Imports a code-split module; if its file is gone (new deploy), reloads instead of failing. */
export async function importOrReload<M>(load: () => Promise<M>): Promise<M> {
  try {
    return await load()
  } catch (error) {
    // While the page reloads, never settle, so React shows the loading state, not an error.
    if (reloadForNewBuild()) return new Promise<M>(() => {})
    throw error
  }
}

/** Vite reports a failed preload of a code-split file with this event. */
export function installStaleBuildReload(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadForNewBuild()) event.preventDefault()
  })
}
