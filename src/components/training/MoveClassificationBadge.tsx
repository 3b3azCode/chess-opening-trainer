import { BookOpen, Check, CheckCheck, LoaderCircle, Minus, Star, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { CLASSIFICATION_BADGES } from '@/themes/classification'
import type { BadgeIcon } from '@/themes/classification'
import type { BadgeKind } from '@/training/move-classification.types'

const ICONS: Readonly<Record<Exclude<BadgeIcon, null>, LucideIcon>> = {
  book: BookOpen,
  star: Star,
  'check-check': CheckCheck,
  check: Check,
  x: X,
  loader: LoaderCircle,
  minus: Minus,
}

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

/** Round classification badge (icon or typographic symbol). Purely presentational. */
export function MoveClassificationBadge({ kind, label, size, attempt = false, className }: MoveClassificationBadgeProps) {
  const style = CLASSIFICATION_BADGES[kind]
  const Icon = style.icon === null ? null : ICONS[style.icon]
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-badge={kind}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-extrabold leading-none shadow-[0_1px_3px_rgba(0,0,0,0.45)] ${
        attempt ? 'outline-2 outline-offset-1 outline-dashed outline-white/80' : ''
      } ${className ?? ''}`}
      style={{
        background: style.background,
        color: style.foreground,
        ...(size === undefined ? { width: '100%', height: '100%', fontSize: '0.5em' } : { width: size, height: size, fontSize: size * 0.5 }),
      }}
    >
      {Icon !== null ? (
        <Icon className={`size-[62%] ${kind === 'pending' ? 'animate-spin' : ''}`} strokeWidth={3} aria-hidden="true" />
      ) : (
        <span aria-hidden="true" className="tracking-tighter">
          {style.symbol}
        </span>
      )}
    </span>
  )
}
