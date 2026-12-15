import { useRef } from 'react'
import type { CheckmateMarks, Color } from '@/chess'
import { checkmateBadgeArtwork } from '@/themes/classification'
import { BADGE_SIZE_PCT, badgeAnchor } from './board.mapping'
import { usePieceSource } from './usePieceSource'

const ARTWORK = checkmateBadgeArtwork()

/**
 * The checkmate mark: one small badge with the "#" of checkmate notation on the corner of the mated
 * king's square, the same size and place as a move classification badge. It pops in as the mating move
 * lands, then stays still. Only for a real checkmate in the displayed position; keyed by the position,
 * so it goes when the position changes (stepping back, a retry, a new game).
 *
 * Decorative (the status text says checkmate): aria-hidden, no pointer events.
 */
export function MateSequence({ mate, orientation }: { mate: CheckmateMarks; orientation: Color }) {
  const { left, top } = badgeAnchor(mate.loserKing, orientation)
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10" data-testid="mate-sequence">
      <div
        className="mate-badge absolute rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.35)]"
        style={{ left: `${left}%`, top: `${top}%`, width: `${BADGE_SIZE_PCT}%`, height: `${BADGE_SIZE_PCT}%` }}
        data-testid="mate-loser"
        data-square={mate.loserKing}
      >
        <BadgeImage />
      </div>
    </div>
  )
}

function BadgeImage() {
  const ref = useRef<HTMLImageElement>(null)
  const src = usePieceSource(ref, ARTWORK, 'plain')
  return <img ref={ref} src={src} alt="" draggable={false} className="block size-full" />
}
