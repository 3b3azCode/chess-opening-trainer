import type { Color, Square } from '@/chess'
import { BADGE_SIZE_PCT, badgeAnchor } from '@/components/board/board.mapping'
import type { BadgeKind } from '@/training/move-classification.types'
import { MoveClassificationBadge } from './MoveClassificationBadge'

interface MoveClassificationOverlayProps {
  square: Square
  orientation: Color
  kind: BadgeKind
  label: string
  /** The badge belongs to a rejected attempt (dashed outline). */
  attempt?: boolean
}

/**
 * Board layer that pins one classification badge to the top-right corner of a square.
 * Positioned in percentages (scales with the board, follows flips) and never receives
 * pointer events, so drag-and-drop and click-to-move are untouched. No layout shift: the
 * layer is absolutely positioned over the board.
 */
export function MoveClassificationOverlay({ square, orientation, kind, label, attempt = false }: MoveClassificationOverlayProps) {
  const { left, top } = badgeAnchor(square, orientation)
  return (
    <div className="pointer-events-none absolute inset-0 z-10" style={{ containerType: 'inline-size' }} data-testid="classification-overlay">
      <div
        className="absolute animate-pop"
        data-square={square}
        style={{ left: `${left}%`, top: `${top}%`, width: `${BADGE_SIZE_PCT}%`, height: `${BADGE_SIZE_PCT}%`, fontSize: `${BADGE_SIZE_PCT}cqw` }}
      >
        <MoveClassificationBadge kind={kind} label={label} attempt={attempt} />
      </div>
    </div>
  )
}
