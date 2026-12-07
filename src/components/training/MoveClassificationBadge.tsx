import type { ReactElement } from 'react'
import { BookOpen, Check, CheckCheck, LoaderCircle, Minus, Star, ThumbsUp, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { CLASSIFICATION_BADGES } from '@/themes/classification'
import type { BadgeIcon } from '@/themes/classification'
import type { BadgeKind } from '@/training/move-classification.types'

/** Crisp vector glyphs for the !/? family (drawn, not typeset, so they look identical everywhere). */
const BANG = (x: number, s = 1) => (
  <g transform={`translate(${x} 12) scale(${s}) translate(-12 -12)`}>
    <line x1="12" y1="4.5" x2="12" y2="13.5" />
    <circle cx="12" cy="19" r="0.6" />
  </g>
)
const QUERY = (x: number, s = 1) => (
  <g transform={`translate(${x} 12) scale(${s}) translate(-12 -12)`}>
    <path d="M8.2 8.6a3.9 3.9 0 1 1 5.6 3.5c-1.2.6-1.8 1.4-1.8 2.7" fill="none" />
    <circle cx="12" cy="19" r="0.6" />
  </g>
)
const GLYPHS: Readonly<Record<string, ReactElement>> = {
  '!': BANG(12),
  '!!': (
    <>
      {BANG(7.2, 0.9)}
      {BANG(16.8, 0.9)}
    </>
  ),
  '?': QUERY(12),
  '??': (
    <>
      {QUERY(7.4, 0.82)}
      {QUERY(16.6, 0.82)}
    </>
  ),
  '?!': (
    <>
      {QUERY(8, 0.82)}
      {BANG(17.4, 0.82)}
    </>
  ),
}

const ICONS: Readonly<Record<Exclude<BadgeIcon, null>, LucideIcon>> = {
  book: BookOpen,
  star: Star,
  'check-check': CheckCheck,
  'thumbs-up': ThumbsUp,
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
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-extrabold leading-none shadow-[inset_0_-2px_0_rgba(0,0,0,0.16),inset_0_0_0_1px_rgba(255,255,255,0.18),0_1px_3px_rgba(0,0,0,0.5)] ${
        attempt ? 'outline-2 outline-offset-1 outline-dashed outline-white/80' : ''
      } ${className ?? ''}`}
      style={{
        background: style.background,
        color: style.foreground,
        ...(size === undefined ? { width: '100%', height: '100%', fontSize: '0.5em' } : { width: size, height: size, fontSize: size * 0.5 }),
      }}
    >
      {Icon !== null ? (
        <Icon className={`size-[60%] ${kind === 'pending' ? 'animate-spin' : ''}`} strokeWidth={kind === 'best' ? 2 : 3} fill={kind === 'best' ? 'currentColor' : 'none'} aria-hidden="true" />
      ) : (
        <svg viewBox="0 0 24 24" className="size-[76%]" stroke="currentColor" fill="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {GLYPHS[style.symbol ?? ''] ?? null}
        </svg>
      )}
    </span>
  )
}
