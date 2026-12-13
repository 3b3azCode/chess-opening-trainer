import { useMemo, useRef } from 'react'
import { LoaderCircle } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { usePieceSource } from '@/components/board/usePieceSource'
import { badgeArtwork, CLASSIFICATION_BADGES } from '@/themes/classification'
import type { BadgeKind } from '@/training/move-classification.types'

interface MoveClassificationBadgeProps {
  kind: BadgeKind
  /** Accessible name, e.g. "Best move". */
  label: string
  /** Pixel size; omit to fill the parent (board overlay). */
  size?: number
  /** Dashed outline: the badge belongs to a rejected attempt, not to a played move. */
  attempt?: boolean
  className?: string
}

/** Round classification badge, drawn at its exact pixel size so its edges are smooth. Purely presentational. */
export function MoveClassificationBadge({ kind, label, size, attempt = false, className }: MoveClassificationBadgeProps) {
  const style = CLASSIFICATION_BADGES[kind]
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-badge={kind}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.35)] ${
        attempt ? 'outline-2 outline-offset-1 outline-dashed outline-white/80' : ''
      } ${className ?? ''}`}
      style={size === undefined ? { width: '100%', height: '100%' } : { width: size, height: size }}
    >
      {style.glyph === null ? (
        <span className="grid size-full place-items-center rounded-full" style={{ background: style.background, color: style.foreground }}>
          <SmoothIcon icon={LoaderCircle} className="size-[62%] animate-spin" strokeWidth={3} />
        </span>
      ) : (
        <BadgeImage kind={kind} />
      )}
    </span>
  )
}

function BadgeImage({ kind }: { kind: BadgeKind }) {
  const ref = useRef<HTMLImageElement>(null)
  const src = usePieceSource(ref, useMemo(() => badgeArtwork(kind), [kind]), 'plain')
  return <img ref={ref} src={src} alt="" aria-hidden="true" draggable={false} className="block size-full" />
}
