import type { MasteryLevel } from '@/progress'

/**
 * Mastery levels form an ordered (sequential) scale in ONE hue: the success green, mixed toward the panel
 * surface for the lower levels, so the order holds in the dark and the light theme alike.
 * "Not practised" is the neutral elevated surface. Never used for text (labels use text tokens).
 */
export const LEVEL_FILL: Record<MasteryLevel, string> = {
  mastered: 'var(--color-success)',
  reviewing: 'color-mix(in srgb, var(--color-success) 62%, var(--color-panel))',
  learning: 'color-mix(in srgb, var(--color-success) 32%, var(--color-panel))',
  new: 'var(--color-elevated)',
}

/** Display order of the stacked mastery bar (strongest first, reading direction). */
export const LEVEL_ORDER: readonly MasteryLevel[] = ['mastered', 'reviewing', 'learning', 'new']
