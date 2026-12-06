/**
 * Injectable random source for training (opponent choices, mixed practice).
 * Tests pass a seeded generator so every "random" session is reproducible.
 */

/** Returns a float in [0, 1). */
export type RandomSource = () => number

/** mulberry32: small, fast, deterministic 32-bit PRNG. Not for cryptography. */
export function seededRandom(seed: number): RandomSource {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Uniform pick; undefined for an empty list. */
export function pickRandom<T>(items: readonly T[], random: RandomSource): T | undefined {
  if (items.length === 0) return undefined
  const index = Math.min(items.length - 1, Math.floor(random() * items.length))
  return items[index]
}

/** Weighted pick (weights <= 0 are ignored); falls back to uniform when all weights are 0. */
export function pickWeighted<T>(items: readonly T[], weightOf: (item: T) => number, random: RandomSource): T | undefined {
  const weights = items.map((item) => Math.max(0, weightOf(item)))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  if (total <= 0) return pickRandom(items, random)
  let roll = random() * total
  for (const [index, item] of items.entries()) {
    roll -= weights[index]!
    if (roll < 0) return item
  }
  return items[items.length - 1]
}
