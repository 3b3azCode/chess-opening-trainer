import { useEffect, useRef } from 'react'
import type { MoveRecord } from '@/chess'
import { buildMoveRows } from './moveRows'
import type { MoveCell } from './moveRows'

interface MoveHistoryProps {
  moves: readonly MoveRecord[]
  /** Number of plies applied in the displayed position. */
  cursor: number
  onSelect: (ply: number) => void
  className?: string
}

/** SAN move list. Click a move to view that position; the current move stays in view. */
export function MoveHistory({ moves, cursor, onSelect, className }: MoveHistoryProps) {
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
        No moves yet. Move a piece on the board to start.
      </div>
    )
  }

  const cell = (data: MoveCell | null, color: 'White' | 'Black', number: number) => {
    if (data === null) return <span className="px-2 py-1 text-fg-subtle">...</span>
    const isCurrent = data.ply === cursor
    return (
      <button
        type="button"
        onClick={() => onSelect(data.ply)}
        aria-current={isCurrent ? 'step' : undefined}
        aria-label={`${color} move ${number}: ${data.san}`}
        className={`truncate rounded-sm px-2 py-1 text-left font-semibold transition-colors ${
          isCurrent ? 'bg-elevated text-fg' : 'text-fg-muted hover:bg-elevated/60 hover:text-fg'
        }`}
      >
        {data.san}
      </button>
    )
  }

  return (
    <ol
      ref={listRef}
      aria-label="Move history"
      className={`relative overflow-y-auto px-2 py-1 text-sm ${className ?? ''}`}
    >
      {rows.map((row, index) => (
        <li
          key={`${row.number}-${index}`}
          className={`grid grid-cols-[3rem_1fr_1fr] items-center rounded-sm ${index % 2 === 1 ? 'bg-sidebar/40' : ''}`}
        >
          <span className="px-2 text-fg-subtle tabular-nums">{row.number}.</span>
          {cell(row.white, 'White', row.number)}
          {cell(row.black, 'Black', row.number)}
        </li>
      ))}
    </ol>
  )
}
