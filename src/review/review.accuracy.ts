/**
 * Accuracy: a faithful TypeScript port of Lichess's published accuracy method.
 *
 * Sources read verbatim on 2026-12-07 (public GitHub):
 *   lila modules/analyse/src/main/AccuracyPercent.scala   fromWinPercents, gameAccuracy
 *   scalachess core/src/main/scala/eval.scala              WinPercent (see win-probability.ts)
 *   scalalib lila/src/main/scala/Maths.scala               weightedMean, harmonicMean,
 *                                                           standardDeviation (population)
 *   lila modules/tree/src/main/Analysis.scala               evals start with the initial position
 *
 * Per move (mover's win percent before → after):
 *   after >= before → 100
 *   otherwise 103.1668100711649 · e^(−0.04354415386753951 · (before − after)) − 3.166924740191411
 *             + 1 ("uncertainty bonus"), clamped to [0, 100]
 *
 * Per game and color: the mean of
 *   - a volatility-weighted mean: each move is weighted by the population standard deviation of
 *     the win percents in a sliding window around it (window = clamp(⌊(n−1)/10⌋, 2, 8) positions,
 *     the first window repeated to pad the start; weight clamped to [0.5, 12]), and
 *   - the harmonic mean (each value floored at 1),
 * so a few big errors pull the score down much more than an arithmetic mean would.
 *
 * Validated against Lichess's own numbers: feeding Lichess's per-ply evaluations into
 * `gameAccuracy` reproduces the accuracy Lichess reports (see src/tests/review.accuracy.test.ts and
 * IMPLEMENTATION_STATUS.md "Game Review overhaul"). Chess.com's CAPS2 formula is not published,
 * so this is not Chess.com's accuracy; it is a published, reproducible method.
 *
 * This file only imports types so the formula can also be run by the benchmark script.
 */

/** Per-move accuracy (0–100) from the mover's win percent before and after the move. */
export function moveAccuracyFromWin(before: number, after: number): number {
  if (after >= before) return 100
  const winDiff = before - after
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * winDiff) - 3.166924740191411
  return Math.max(0, Math.min(100, raw + 1))
}

export function populationStdDev(values: readonly number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length)
}

export function weightedMean(pairs: readonly (readonly [number, number])[]): number | null {
  if (pairs.length === 0) return null
  let value = 0
  let weight = 0
  for (const [v, w] of pairs) {
    value += v * w
    weight += w
  }
  return weight === 0 ? null : value / weight
}

export function harmonicMean(values: readonly number[]): number | null {
  if (values.length === 0) return null
  return values.length / values.reduce((sum, value) => sum + 1 / Math.max(1, value), 0)
}

export interface GameAccuracy {
  readonly w: number | null
  readonly b: number | null
  /** Per-move accuracy, index k = move from position k to k+1 (null when an eval is missing). */
  readonly moves: readonly (number | null)[]
}

/**
 * @param whiteWinPercents White's win percent of every position, starting with the position
 *   BEFORE the first move (length = plies + 1); null when that position has no evaluation.
 * @param startColor the side that played the first move.
 */
export function gameAccuracy(whiteWinPercents: readonly (number | null)[], startColor: 'w' | 'b'): GameAccuracy {
  const all = whiteWinPercents
  const n = all.length
  const windowSize = Math.max(2, Math.min(8, Math.floor((n - 1) / 10)))
  const windows: (readonly (number | null)[])[] = []
  const first = all.slice(0, windowSize)
  for (let i = 0; i < Math.min(windowSize, n) - 2; i += 1) windows.push(first)
  for (let i = 0; i + windowSize <= n; i += 1) windows.push(all.slice(i, i + windowSize))
  const weights = windows.map((window) =>
    window.every((value) => value !== null) ? Math.max(0.5, Math.min(12, populationStdDev(window as number[]))) : null,
  )

  const perColor = { w: { weighted: [] as [number, number][], plain: [] as number[] }, b: { weighted: [] as [number, number][], plain: [] as number[] } }
  const moves: (number | null)[] = []
  for (let i = 0; i + 1 < n; i += 1) {
    const color: 'w' | 'b' = (i % 2 === 0) === (startColor === 'w') ? 'w' : 'b'
    const prev = all[i] ?? null
    const next = all[i + 1] ?? null
    // Lichess zips the move pairs with the window weights; a missing weight drops the move.
    const weight = i < weights.length ? weights[i] : undefined
    if (prev === null || next === null) {
      moves.push(null)
      continue
    }
    const accuracy = color === 'w' ? moveAccuracyFromWin(prev, next) : moveAccuracyFromWin(100 - prev, 100 - next)
    moves.push(accuracy)
    if (weight === undefined || weight === null) continue
    perColor[color].weighted.push([accuracy, weight])
    perColor[color].plain.push(accuracy)
  }
  const combine = (color: 'w' | 'b'): number | null => {
    const weighted = weightedMean(perColor[color].weighted)
    const harmonic = harmonicMean(perColor[color].plain)
    return weighted === null || harmonic === null ? null : (weighted + harmonic) / 2
  }
  return { w: combine('w'), b: combine('b'), moves }
}
