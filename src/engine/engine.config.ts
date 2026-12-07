/**
 * Engine configuration model, defaults and safe bounds.
 *
 * Phase 3 exposes only what is needed to verify and use the integration; a full
 * settings screen and persisted preferences belong to Phase 8.
 * Full strength always: UCI_LimitStrength stays off and Skill Level stays at its maximum.
 */
import type { UciOption } from './engine.types'

export type AnalysisMode = 'standard' | 'deep'

export interface EngineConfig {
  readonly threads: number
  readonly hashMb: number
  readonly multiPv: number
  readonly standardDepth: number
  readonly deepDepth: number
  /** Optional time cap per search (ms). Undefined = depth only. */
  readonly movetimeMs?: number
  readonly mode: AnalysisMode
  /** Analyze automatically after every position change while analysis is enabled. */
  readonly autoAnalyze: boolean
  readonly showEvaluation: boolean
}

export const ENGINE_LIMITS = {
  minDepth: 1,
  maxDepth: 30,
  minMultiPv: 1,
  maxMultiPv: 5,
  minHashMb: 16,
  /** Kept modest: WASM memory is shared with the page; 16 GB host, 32-bit WASM heap. */
  maxHashMb: 256,
  minThreads: 1,
  /**
   * Never take every core: resolveThreads also caps at half the logical cores, leaving room for
   * the UI, the 3D backdrop and the rest of the system (Stockfish docs: use fewer threads than
   * the machine has when other work runs). 12 logical cores → 6 threads.
   */
  maxThreads: 8,
} as const

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  /** Upper request; the applied count is hardware-aware (resolveThreads). */
  threads: 8,
  /** Stockfish docs: 64–128 MB suits analysis of this depth; review verification goes to 20–24. */
  hashMb: 128,
  multiPv: 3,
  standardDepth: 16,
  deepDepth: 22,
  mode: 'standard',
  autoAnalyze: true,
  showEvaluation: true,
}

/** Timeouts (ms). Loading includes downloading and compiling a ~95 MB WASM file. */
export const ENGINE_TIMEOUTS = {
  handshakeMs: 90_000,
  readyMs: 20_000,
  /** How long to wait for `bestmove` after `stop` before replacing the worker. */
  stopMs: 4_000,
  /** Upper bound for one search (deep searches on slow machines included). */
  searchMs: 180_000,
} as const

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function depthFor(config: EngineConfig): number {
  const depth = config.mode === 'deep' ? config.deepDepth : config.standardDepth
  return clamp(depth, ENGINE_LIMITS.minDepth, ENGINE_LIMITS.maxDepth)
}

/** Clamps a requested spin value to the app limits AND the engine's own advertised min/max. */
export function clampToOption(value: number, appMin: number, appMax: number, option: UciOption | undefined): number {
  const min = Math.max(appMin, option?.min ?? appMin)
  const max = Math.min(appMax, option?.max ?? appMax)
  return clamp(value, min, Math.max(min, max))
}

/**
 * Threads to request: the configured value, never more than half of the logical cores
 * (minimum 1), never more than the app maximum, and 1 for single-threaded builds.
 */
export function resolveThreads(requested: number, hardwareConcurrency: number | undefined, threaded: boolean): number {
  if (!threaded) return 1
  const cores = hardwareConcurrency !== undefined && hardwareConcurrency > 0 ? hardwareConcurrency : 2
  const cap = Math.max(1, Math.floor(cores / 2))
  return clamp(requested, ENGINE_LIMITS.minThreads, Math.min(ENGINE_LIMITS.maxThreads, cap))
}
