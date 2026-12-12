import { useEffect, useRef } from 'react'
import type { Color, MoveRecord } from '@/chess'
import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import { useI18n } from '@/i18n'
import type { BadgeKind } from '@/training/move-classification.types'
import { buildMoveRows } from './moveRows'
import type { MoveCell } from './moveRows'

interface MoveHistoryProps {
  moves: readonly MoveRecord[]
  /** Number of plies applied in the displayed position. */
  cursor: number
  onSelect: (ply: number) => void
  className?: string
  /** Optional classification badge per move (index = ply - 1), shown after the SAN. */
  badges?: readonly (MoveBadge | null)[]
}

export interface MoveBadge {
  readonly kind: BadgeKind
  /** Classification name, e.g. "Best move" (used in the accessible label and tooltip). */
  readonly label: string
}

/** SAN move list. Click a move to view that position; the current move stays in view. */
export function MoveHistory({ moves, cursor, onSelect, className, badges }: MoveHistoryProps) {
  const { m } = useI18n()
  const listRef = useRef<HTMLOListElement>(null)
  const rows = buildMoveRows(moves)

  // Keep the current move visible inside the list (never scrolls the page).
  useEffect(() => {
    const list = listRef.current
    if (list === null) return
    if (cursor === 0) {
      list.scrollTop = 0
      return
    }
    const active = list.querySelector<HTMLElement>('[aria-current="step"]')
    if (active === null) return
    const row = active.closest('li') ?? active
    const top = row.offsetTop
    const bottom = top + row.offsetHeight
    if (top < list.scrollTop) list.scrollTop = top
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
  }, [cursor, moves.length])

  if (moves.length === 0) {
    return (
      <div className={`px-4 py-3 text-sm text-fg-subtle ${className ?? ''}`}>
        {m.moves.empty}
      </div>
    )
  }

  const cell = (data: MoveCell | null, color: Color, number: number) => {
    if (data === null) return <span className="px-2 py-1 text-fg-subtle">...</span>
    const isCurrent = data.ply === cursor
    const badge = badges?.[data.ply - 1] ?? null
    const label = m.moves.moveAria(color, number, data.san)
    return (
      <button
        type="button"
        onClick={() => onSelect(data.ply)}
        aria-current={isCurrent ? 'step' : undefined}
        aria-label={badge === null ? label : `${label} — ${badge.label}`}
        title={badge === null ? undefined : `${number}${color === 'w' ? '.' : '...'} ${data.san} — ${badge.label}`}
        className={`flex min-w-0 items-center gap-1.5 truncate rounded-sm px-2 py-1 max-lg:py-2 text-start font-semibold transition-colors ${
          isCurrent ? 'bg-elevated text-fg' : 'text-fg-muted hover:bg-elevated/60 hover:text-fg'
        }`}
      >
        {badge !== null && <MoveClassificationBadge kind={badge.kind} label={badge.label} size={16} />}
        <span className="truncate">{data.san}</span>
      </button>
    )
  }

  return (
    <ol
      ref={listRef}
      aria-label={m.moves.history}
      dir="ltr"
      className={`relative overflow-y-auto px-2 py-1 text-sm ${className ?? ''}`}
    >
      {rows.map((row, index) => (
        <li
          key={`${row.number}-${index}`}
          className={`grid grid-cols-[3rem_1fr_1fr] items-center rounded-sm ${index % 2 === 1 ? 'bg-sidebar/40' : ''}`}
        >
          <span className="px-2 text-fg-subtle tabular-nums">{row.number}.</span>
          {cell(row.white, 'w', row.number)}
          {cell(row.black, 'b', row.number)}
        </li>
      ))}
    </ol>
  )
}
