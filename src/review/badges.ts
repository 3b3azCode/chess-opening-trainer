import type { BadgeKind } from '@/training/move-classification.types'
import type { MoveCategory } from './review.types'

/** Review category → badge kind of the shared classification registry (themes/classification.ts). */
export function badgeKindOf(category: MoveCategory, pending = false): BadgeKind {
  if (pending) return 'pending'
  return category === 'miss' ? 'miss' : category
}
