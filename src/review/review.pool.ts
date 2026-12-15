/**
 * Engines for one game review: several Stockfish workers, one thread each, that search different
 * positions at the same time.
 *
 * Why not the shared multi-threaded engine: a review is hundreds of short, independent searches.
 * Measured in Chrome on a 12-core PC (65 positions at depth 16, hash cleared before each search):
 * one engine with 6 threads took 61 s, one engine with 1 thread 24 s, six 1-thread engines 6 s.
 * One thread with a cleared hash also makes the result repeatable: the same game gets the same
 * numbers on every run and on every device. The live analysis keeps the shared engine.
 *
 * Loading: the engine file (about 95 MB) is read ONCE (normally from the browser cache, since the
 * shared engine uses the same file) and handed to every worker as a blob: URL. Workers that fetch
 * the file themselves at the same time failed in Chrome ("Failed to read from a ReadableStream"),
 * and starting them one after another cost about 4.4 s each.
 *
 * The workers exist only while a review runs; `dispose` frees their memory.
 */
import { createWorkerTransport, detectCapabilities, EngineService, engineBuild, planBuilds } from '@/engine'
import type { EngineBuild } from '@/engine'
import type { EngineLike } from '@/training/engine-classifier'

/** Hash per worker (MB): the hash is cleared before every search, so a small one is enough. */
const POOL_HASH_MB = 16
/** Most workers on any machine. */
const MAX_WORKERS = 6
/** Without a memory figure (Safari, Firefox) stay modest: each worker holds about 300 MB. */
const MAX_WORKERS_UNKNOWN_MEMORY = 3

/**
 * How many workers this device can run: half the logical cores (the rest stays free for the page,
 * as for the shared engine) and, where the browser reports memory, one worker per 2 GB.
 */
export function reviewPoolSize(hardwareConcurrency: number | undefined, deviceMemoryGb: number | undefined): number {
  const cores = hardwareConcurrency !== undefined && hardwareConcurrency > 0 ? hardwareConcurrency : 2
  let size = Math.floor(cores / 2)
  size = deviceMemoryGb !== undefined && deviceMemoryGb > 0 ? Math.min(size, Math.floor(deviceMemoryGb / 2)) : Math.min(size, MAX_WORKERS_UNKNOWN_MEMORY)
  return Math.max(1, Math.min(MAX_WORKERS, size))
}

export interface ReviewPool {
  readonly clients: readonly EngineLike[]
  /** The build the workers run (the shared engine's, multi-threaded build set to one thread when possible). */
  readonly build: EngineBuild
  /** The engine's own name (UCI `id name`), the same on every run: part of a saved review's identity. */
  readonly name: string
  dispose(): void
}

export type ReviewPoolFactory = (size: number) => Promise<ReviewPool | null>

/** Starts `size` workers and resolves with those that started; null when none did. */
export const createReviewPool: ReviewPoolFactory = async (size) => {
  const plan = planBuilds(detectCapabilities())
  if (!plan.ok || plan.builds[0] === undefined) return null
  const build = engineBuild(plan.builds[0], window.location.origin, import.meta.env.BASE_URL)
  const response = await fetch(build.wasmUrl, { credentials: 'same-origin' })
  if (!response.ok || !(response.headers.get('content-type') ?? '').includes('application/wasm')) return null
  const wasmUrl = URL.createObjectURL(new Blob([await response.arrayBuffer()], { type: 'application/wasm' }))
  const shared: EngineBuild = { ...build, wasmUrl }
  const services = Array.from(
    { length: size },
    () =>
      new EngineService({
        transportFactory: createWorkerTransport,
        planBuilds: () => ({ plan, builds: [shared] }),
        threads: 1,
        hashMb: POOL_HASH_MB,
        freshHashEachSearch: true,
        emitIntervalMs: 1000,
      }),
  )
  try {
    const started = await Promise.all(services.map((service) => service.init().then(() => true, () => false)))
    const ready = services.filter((_, index) => started[index] === true)
    services.forEach((service, index) => {
      if (started[index] !== true) service.dispose()
    })
    if (ready.length === 0) return null
    const name = ready[0]?.getState().identity?.name ?? build.label
    return { clients: ready, build, name, dispose: () => ready.forEach((service) => service.dispose()) }
  } finally {
    // Every worker has compiled its copy by now; the page does not need to keep 95 MB around.
    URL.revokeObjectURL(wasmUrl)
  }
}

/** The device's memory in GB where the browser reports it (Chromium), otherwise undefined. */
export function deviceMemoryGb(): number | undefined {
  if (typeof navigator === 'undefined') return undefined
  const value = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return typeof value === 'number' ? value : undefined
}
