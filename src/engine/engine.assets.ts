/**
 * The verified Stockfish 19 builds and how to pick one.
 *
 * Files are prepared locally by scripts/prepare-engine.mjs from the pinned npm package
 * stockfish@19.0.1 (SHA-256 checked against the upstream release) into
 * public/engine/stockfish/. Only full-strength builds exist here: Lite and ASM are never
 * copied or referenced.
 */
import type { EngineBuild, EngineBuildId } from './engine.types'

export const ENGINE_ASSET_DIR = 'engine/stockfish/'

function assetUrl(file: string, origin: string, base: string): string {
  return new URL(`${base}${ENGINE_ASSET_DIR}${file}`, origin).href
}

export function engineBuild(id: EngineBuildId, origin: string, base: string): EngineBuild {
  if (id === 'stockfish-19-full-mt') {
    return {
      id,
      label: 'Stockfish 19 Full, multi-threaded',
      scriptUrl: assetUrl('stockfish-19.js', origin, base),
      wasmUrl: assetUrl('stockfish-19.wasm', origin, base),
      threaded: true,
    }
  }
  return {
    id,
    label: 'Stockfish 19 Full, single-threaded',
    scriptUrl: assetUrl('stockfish-19-single.js', origin, base),
    wasmUrl: assetUrl('stockfish-19-single.wasm', origin, base),
    threaded: false,
  }
}

export interface RuntimeCapabilities {
  readonly webAssembly: boolean
  readonly workers: boolean
  readonly sharedArrayBuffer: boolean
  readonly crossOriginIsolated: boolean
}

export function detectCapabilities(scope: typeof globalThis = globalThis): RuntimeCapabilities {
  return {
    webAssembly: typeof scope.WebAssembly === 'object',
    workers: typeof scope.Worker === 'function',
    sharedArrayBuffer: typeof scope.SharedArrayBuffer === 'function',
    crossOriginIsolated: scope.crossOriginIsolated === true,
  }
}

export type BuildPlan =
  | { readonly ok: true; readonly builds: readonly EngineBuildId[]; readonly reason: string | null }
  | { readonly ok: false; readonly reason: string }

/**
 * Ordered list of builds to try. The multi-threaded build first when the page is
 * cross-origin isolated; the full-strength single-threaded build otherwise (with the
 * reason, so the UI can say why it is single-threaded).
 */
export function planBuilds(caps: RuntimeCapabilities): BuildPlan {
  if (!caps.webAssembly || !caps.workers) {
    return { ok: false, reason: 'This browser lacks WebAssembly or Web Worker support.' }
  }
  if (caps.sharedArrayBuffer && caps.crossOriginIsolated) {
    return { ok: true, builds: ['stockfish-19-full-mt', 'stockfish-19-full-st'], reason: null }
  }
  return {
    ok: true,
    builds: ['stockfish-19-full-st'],
    reason: 'The page is not cross-origin isolated (SharedArrayBuffer unavailable), so multi-threading is off.',
  }
}
