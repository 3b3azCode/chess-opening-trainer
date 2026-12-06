/**
 * Board annotations (arrows and marked squares).
 *
 * Every annotation has an owner so independent producers can coexist:
 * the user draws "user" annotations, while future hint and engine features
 * replace only their own layer and never wipe the user's drawings.
 */
import type { Square } from '@/chess'

/** "training": transient training feedback (for example a rejected attempt), owned by a session. */
export type AnnotationOwner = 'user' | 'hint' | 'engine' | 'training'

export type AnnotationColor = 'green' | 'red' | 'orange' | 'blue'

export interface ArrowAnnotation {
  readonly kind: 'arrow'
  readonly owner: AnnotationOwner
  readonly from: Square
  readonly to: Square
  readonly color: AnnotationColor
}

export interface SquareAnnotation {
  readonly kind: 'square'
  readonly owner: AnnotationOwner
  readonly square: Square
  readonly color: AnnotationColor
}

export type Annotation = ArrowAnnotation | SquareAnnotation
