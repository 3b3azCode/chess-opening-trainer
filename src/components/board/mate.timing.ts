/**
 * "The King's Collapse": the timeline of the checkmate sequence (about 1.7 s), shared by the board's
 * square light and the overlay. Under prefers-reduced-motion the global rule cuts every animation to
 * its end state, so only the final static marks show.
 */

/** Long, soft deceleration for light and rings. */
export const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'

/**
 * A damped spring as a CSS `linear()` easing: x(t) = 1 - e^(-zwt) (cos(wd t) + zw/wd sin(wd t)),
 * sampled over the animation's duration. `damping` 0..1 (lower = more overshoot).
 */
export function springEasing(damping: number, omega = 13, samples = 48): string {
  const wd = omega * Math.sqrt(1 - damping * damping)
  const points: string[] = []
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const decay = Math.exp(-damping * omega * t)
    const x = i === samples ? 1 : 1 - decay * (Math.cos(wd * t) + ((damping * omega) / wd) * Math.sin(wd * t))
    points.push(x.toFixed(4))
  }
  return `linear(${points.join(', ')})`
}

const LINEAR_SUPPORTED = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timing-function', 'linear(0, 1)')

/** The spring, or a close cubic-bezier where `linear()` is not supported. */
export const SPRING_SOFT = LINEAR_SUPPORTED ? springEasing(0.62) : 'cubic-bezier(0.34, 1.3, 0.64, 1)'
export const SPRING_FIRM = LINEAR_SUPPORTED ? springEasing(0.48, 15) : 'cubic-bezier(0.34, 1.5, 0.64, 1)'

/** Start times (ms) of the fixed beats. */
export const MATE_BEATS = {
  defeatAfterHit: 300,
  crackAfterHit: 640,
  winnerLight: 820,
  victoryEmblem: 960,
  shine: 1460,
} as const

export interface LineTiming {
  /** Each square on the mating lines with its start, from the checking piece toward the king. */
  readonly squares: readonly { readonly square: string; readonly delay: number }[]
  /** When the red reaches the king. */
  readonly hit: number
}

/**
 * The red runs along the mating lines one square at a time, from the checking piece to the king,
 * inside a fixed window so a long line stays quick. Squares of several lines at the same distance
 * light together.
 */
export function lineTiming(lines: readonly { readonly path: readonly string[] }[]): LineTiming {
  const longest = Math.max(0, ...lines.map((line) => line.path.length))
  const step = longest > 1 ? Math.min(80, 300 / (longest - 1)) : 80
  const squares = lines.flatMap((line) =>
    line.path.map((square, index) => ({ square, delay: Math.round((longest - line.path.length + index) * step) })),
  )
  return { squares, hit: Math.round(longest * step) + 40 }
}
