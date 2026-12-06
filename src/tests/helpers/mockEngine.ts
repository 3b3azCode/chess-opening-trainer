/**
 * Deterministic stand-in for a Stockfish worker. Speaks just enough UCI for the
 * EngineService tests; search output is pushed by each test with emit().
 */
import type { EngineBuild } from '@/engine/engine.types'
import type { EngineTransport, TransportFactory, TransportHandlers } from '@/engine/engine.transport'
import { planBuilds } from '@/engine/engine.assets'
import type { BuildPlan } from '@/engine/engine.assets'

export const MT_BUILD: EngineBuild = {
  id: 'stockfish-19-full-mt',
  label: 'Stockfish 19 Full, multi-threaded',
  scriptUrl: 'http://localhost/engine/stockfish/stockfish-19.js',
  wasmUrl: 'http://localhost/engine/stockfish/stockfish-19.wasm',
  threaded: true,
}

export const ST_BUILD: EngineBuild = {
  id: 'stockfish-19-full-st',
  label: 'Stockfish 19 Full, single-threaded',
  scriptUrl: 'http://localhost/engine/stockfish/stockfish-19-single.js',
  wasmUrl: 'http://localhost/engine/stockfish/stockfish-19-single.wasm',
  threaded: false,
}

/** Real option lines printed by Stockfish 19 WASM Multithreaded (captured in the browser). */
export const SF19_HANDSHAKE = [
  'Stockfish 19 WASM Multithreaded by the Stockfish developers (see AUTHORS file)',
  'id name Stockfish 19 WASM Multithreaded',
  'id author the Stockfish developers (see AUTHORS file)',
  'option name Threads type spin default 1 min 1 max 32',
  'option name Hash type spin default 16 min 1 max 33554432',
  'option name Clear Hash type button',
  'option name Ponder type check default false',
  'option name MultiPV type spin default 1 min 1 max 256',
  'option name Skill Level type spin default 20 min 0 max 20',
  'option name Move Overhead type spin default 10 min 0 max 5000',
  'option name nodestime type spin default 0 min 0 max 10000',
  'option name UCI_Chess960 type check default false',
  'option name UCI_LimitStrength type check default false',
  'option name UCI_Elo type spin default 1320 min 1320 max 3190',
  'option name UCI_ShowWDL type check default false',
  'option name EvalFile type string default nn-1a298aa575a0.nnue',
  'uciok',
]

export interface MockWorker {
  readonly build: EngineBuild
  readonly sent: string[]
  terminated: boolean
  emit(...lines: string[]): void
  crash(message?: string): void
}

export interface MockEngineOptions {
  /** Lines answered to "uci"; null = never answer (handshake timeout). */
  handshake?: readonly string[] | null
  /** Answer "isready" with "readyok" automatically. */
  autoReady?: boolean
  /** Answer "stop" with this bestmove line automatically (null = do not answer). */
  bestmoveOnStop?: string | null
  /** Make the factory reject for these builds. */
  failBuilds?: readonly string[]
  /** Per-build handshake override. */
  handshakeFor?: Partial<Record<string, readonly string[] | null>>
}

export class MockEngine {
  readonly workers: MockWorker[] = []
  readonly options: MockEngineOptions

  constructor(options: MockEngineOptions = {}) {
    this.options = options
  }

  get last(): MockWorker {
    const worker = this.workers[this.workers.length - 1]
    if (worker === undefined) throw new Error('no worker created')
    return worker
  }

  readonly factory: TransportFactory = async (build, handlers) => {
    if (this.options.failBuilds?.includes(build.id)) throw new Error(`cannot load ${build.id}`)
    const worker = this.createWorker(build, handlers)
    this.workers.push(worker)
    return worker.transport
  }

  private createWorker(build: EngineBuild, handlers: TransportHandlers): MockWorker & { transport: EngineTransport } {
    const options = this.options
    const handshake =
      options.handshakeFor !== undefined && build.id in options.handshakeFor
        ? options.handshakeFor[build.id]
        : options.handshake === undefined
          ? SF19_HANDSHAKE
          : options.handshake
    const worker: MockWorker & { transport: EngineTransport } = {
      build,
      sent: [],
      terminated: false,
      emit: (...lines) => {
        if (!worker.terminated) for (const line of lines) handlers.onLine(line)
      },
      crash: (message = 'Engine worker error (boom).') => {
        if (!worker.terminated) handlers.onError(message)
      },
      transport: {
        send: (command) => {
          if (worker.terminated) return
          worker.sent.push(command)
          if (command === 'uci' && handshake !== null && handshake !== undefined) worker.emit(...handshake)
          if (command === 'isready' && (options.autoReady ?? true)) worker.emit('readyok')
          if (command === 'stop' && options.bestmoveOnStop !== undefined && options.bestmoveOnStop !== null) {
            worker.emit(options.bestmoveOnStop)
          }
        },
        terminate: () => {
          worker.terminated = true
        },
      },
    }
    return worker
  }
}

export function planFor(builds: readonly EngineBuild[], reason: string | null = null): () => {
  plan: BuildPlan
  builds: readonly EngineBuild[]
} {
  return () => ({ plan: { ok: true, builds: builds.map((build) => build.id), reason }, builds })
}

export function unsupportedPlan(): () => { plan: BuildPlan; builds: readonly EngineBuild[] } {
  return () => ({
    plan: planBuilds({ webAssembly: false, workers: true, sharedArrayBuffer: false, crossOriginIsolated: false }),
    builds: [],
  })
}

/** Lets pending promise callbacks run (transport factory, awaited barriers). */
export async function flush(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await Promise.resolve()
}
