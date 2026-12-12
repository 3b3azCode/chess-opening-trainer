/**
 * Stored engine settings ("cot.engine"): threads, hash, candidate lines and the two depths.
 * Device-only on purpose (not part of the account sync): they depend on this machine's CPU and
 * memory. The engine store owns the live values; this module only validates, reads and writes.
 */
import { DEFAULT_ENGINE_CONFIG, detectCapabilities, engineBuild, planBuilds, resolveThreads } from '@/engine'
import type { EngineConfig } from '@/engine'

export const ENGINE_PREFS_KEY = 'cot.engine'

export type EnginePrefs = Pick<EngineConfig, 'threads' | 'hashMb' | 'multiPv' | 'standardDepth' | 'deepDepth'>

export const HASH_CHOICES = [32, 64, 128, 256] as const

/** What Settings offers; all inside ENGINE_LIMITS. Deep never goes below Standard. */
export const ENGINE_PREF_RANGES = {
  threads: { min: 1, max: 8 },
  multiPv: { min: 1, max: 5 },
  standardDepth: { min: 8, max: 18 },
  deepDepth: { min: 18, max: 30 },
} as const

export const DEFAULT_ENGINE_PREFS: EnginePrefs = {
  threads: DEFAULT_ENGINE_CONFIG.threads,
  hashMb: DEFAULT_ENGINE_CONFIG.hashMb,
  multiPv: DEFAULT_ENGINE_CONFIG.multiPv,
  standardDepth: DEFAULT_ENGINE_CONFIG.standardDepth,
  deepDepth: DEFAULT_ENGINE_CONFIG.deepDepth,
}

export function parseEnginePrefs(text: string | null): EnginePrefs {
  let raw: Record<string, unknown> = {}
  try {
    raw = (JSON.parse(text ?? '{}') ?? {}) as Record<string, unknown>
  } catch {
    // Damaged entry: defaults below.
  }
  const inRange = (key: keyof typeof ENGINE_PREF_RANGES): number => {
    const value = raw[key]
    const { min, max } = ENGINE_PREF_RANGES[key]
    return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : DEFAULT_ENGINE_PREFS[key]
  }
  return {
    threads: inRange('threads'),
    hashMb: HASH_CHOICES.find((choice) => choice === raw.hashMb) ?? DEFAULT_ENGINE_PREFS.hashMb,
    multiPv: inRange('multiPv'),
    standardDepth: inRange('standardDepth'),
    deepDepth: inRange('deepDepth'),
  }
}

export function readEnginePrefs(): EnginePrefs {
  try {
    return parseEnginePrefs(window.localStorage.getItem(ENGINE_PREFS_KEY))
  } catch {
    return DEFAULT_ENGINE_PREFS
  }
}

export function writeEnginePrefs({ threads, hashMb, multiPv, standardDepth, deepDepth }: EnginePrefs): void {
  try {
    window.localStorage.setItem(ENGINE_PREFS_KEY, JSON.stringify({ threads, hashMb, multiPv, standardDepth, deepDepth }))
  } catch {
    // Storage unavailable: the choice still applies for this visit.
  }
}

/** Most threads the engine would use here: half the logical cores, or 1 without the threaded build. */
export function availableThreads(): number {
  const plan = planBuilds(detectCapabilities())
  const first = plan.ok ? plan.builds[0] : undefined
  const threaded = first !== undefined && engineBuild(first, window.location.origin, import.meta.env.BASE_URL).threaded
  return resolveThreads(ENGINE_PREF_RANGES.threads.max, navigator.hardwareConcurrency, threaded)
}
