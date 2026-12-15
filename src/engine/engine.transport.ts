/**
 * Transport between EngineService and one Stockfish worker. It is the only module that
 * knows how the stockfish.js distribution is loaded; EngineService only sees text lines.
 *
 * Loading (verified against stockfish.js 19.0.1):
 * - The engine script is a CLASSIC worker script (no ES module syntax). It reads the WASM
 *   URL from `location.hash` and, in the multi-threaded build, spawns its pthread workers
 *   with `new Worker(self.location.href)`.
 * - We fetch the script and start the worker from a same-origin Blob URL, passing the WASM
 *   URL in the hash. The pthread workers are then nested Blob-URL workers, which also works
 *   in embedded Chromium shells that refuse nested workers loaded from a network URL.
 *   The bytes are exactly the verified script; nothing is modified.
 * - Output arrives as strings via postMessage (one or more UCI lines). Non-string messages
 *   (download progress objects) are ignored.
 * - A pthread start failure surfaces as an uncaught error in the worker (`worker.onerror`).
 *   A MISSING WASM does not (the worker just hangs), so the WASM URL is checked up front.
 */
import type { EngineBuild } from './engine.types'

export interface EngineTransport {
  send(command: string): void
  terminate(): void
}

export interface TransportHandlers {
  onLine(line: string): void
  onError(message: string): void
}

export type TransportFactory = (build: EngineBuild, handlers: TransportHandlers) => Promise<EngineTransport>

export const createWorkerTransport: TransportFactory = async (build, handlers) => {
  const response = await fetch(build.scriptUrl, { credentials: 'same-origin' })
  if (!response.ok) {
    throw new Error(`Engine script ${build.scriptUrl} could not be loaded (HTTP ${response.status}).`)
  }
  const source = await response.text()
  // A missing file can come back as the SPA's index.html: never run HTML as a worker.
  if (source.trimStart().startsWith('<')) {
    throw new Error(`Engine script ${build.scriptUrl} is missing (got an HTML page). Run "npm run engine:prepare".`)
  }

  // stockfish.js fails SILENTLY when its WASM is missing (an unhandled rejection inside the
  // worker, no error event), so check the file up front with a cheap HEAD request. A blob: URL
  // (review.pool.ts hands several workers one copy already in memory) needs no check.
  const inMemory = build.wasmUrl.startsWith('blob:')
  const wasm = inMemory ? null : await fetch(build.wasmUrl, { method: 'HEAD', credentials: 'same-origin' })
  const wasmType = wasm?.headers.get('content-type') ?? ''
  if (wasm !== null && (!wasm.ok || !wasmType.includes('application/wasm'))) {
    throw new Error(
      `Engine WASM ${build.wasmUrl} is missing or not served as application/wasm ` +
        `(HTTP ${wasm.status}, ${wasmType || 'no content type'}). Run "npm run engine:prepare".`,
    )
  }

  const blobUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
  let worker: Worker
  try {
    worker = new Worker(`${blobUrl}#${encodeURIComponent(build.wasmUrl)}`, { name: build.id })
  } catch (error) {
    URL.revokeObjectURL(blobUrl)
    throw error
  }

  let terminated = false
  worker.onmessage = (event: MessageEvent<unknown>) => {
    if (terminated || typeof event.data !== 'string') return
    for (const line of event.data.split('\n')) {
      if (line.trim().length > 0) handlers.onLine(line)
    }
  }
  worker.onerror = (event: ErrorEvent) => {
    event.preventDefault()
    if (terminated) return
    const detail = typeof event.message === 'string' && event.message.length > 0 ? event.message : 'unknown error'
    handlers.onError(`Engine worker error (${detail}).`)
  }
  worker.onmessageerror = () => {
    if (!terminated) handlers.onError('Engine worker sent an unreadable message.')
  }

  return {
    send(command) {
      if (!terminated) worker.postMessage(command)
    },
    terminate() {
      if (terminated) return
      terminated = true
      worker.onmessage = null
      worker.onerror = null
      worker.onmessageerror = null
      worker.terminate()
      URL.revokeObjectURL(blobUrl)
    },
  }
}
