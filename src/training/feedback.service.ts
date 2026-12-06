/**
 * Structured training feedback. The session only produces DATA (kind, SAN, authored note,
 * variation ids); the UI turns it into localized text. Explanations come from repertoire notes
 * or from real engine evidence, never from invented tactics.
 */
import type { MoveNote } from '@/openings/opening.types'
import type { AttemptValidation, TrainingGraph } from './repertoire.validator'
import type { Feedback } from './training.types'

export interface FeedbackInput {
  readonly graph: TrainingGraph
  readonly validation: AttemptValidation
  readonly attemptId: string
  readonly san: string
  /** Variations whose notes are preferred (teaching line first). */
  readonly variationIds: readonly string[]
  /** The recommended move of the position (for comparing alternatives). */
  readonly mainSan: string | null
  /** False for a Learn alternative that is not followed yet. */
  readonly committed: boolean
  /** No hint used and no earlier wrong attempt at this position. */
  readonly independent: boolean
}

export function feedbackForAttempt(input: FeedbackInput): Feedback {
  const { graph, validation, attemptId, san } = input
  const note = (): MoveNote | null => (validation.edge === null ? null : graph.note(validation.edge, input.variationIds))
  switch (validation.verdict) {
    case 'repertoire-primary':
      return { kind: 'correct', attemptId, san, note: note(), independent: input.independent }
    case 'repertoire-alternative':
      return { kind: 'alternative', attemptId, san, note: note(), mainSan: input.mainSan, committed: input.committed }
    case 'transposition':
      return { kind: 'transposition', attemptId, san, variationIds: validation.scoped?.variationIds ?? [] }
    case 'book-outside-selection':
      return { kind: 'outside-selection', attemptId, san, note: note(), variationIds: validation.outsideVariationIds }
    case 'known-mistake':
      return { kind: 'known-mistake', attemptId, san, note: note() }
    default:
      return { kind: 'outside-repertoire', attemptId, san }
  }
}
