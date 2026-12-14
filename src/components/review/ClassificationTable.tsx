import type { CSSProperties, ReactNode } from 'react'
import type { Color } from '@/chess'
import type { ImportedPlayer } from '@/games/game.types'
import { useI18n } from '@/i18n'
import type { Selection } from '@/review/review.store'
import { badgeKindOf } from '@/review/badges'
import { REVIEW_CATEGORIES } from '@/review/review.types'
import type { ReviewCategory, ReviewSummary } from '@/review/review.types'
import { CLASSIFICATION_BADGES } from '@/themes/classification'
import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import { Avatar } from './Avatar'
import { Ring } from './Ring'

/**
 * ONE shared grid for the player headers and every classification row, so usernames, avatars,
 * accuracy and counts always line up:
 *   [ classification name | reviewed player's count | ONE shared icon | opponent's count ]
 */
export const TABLE_GRID = 'grid grid-cols-[minmax(0,1fr)_6rem_1.75rem_6rem] items-center'

/** A category nobody played says nothing, so its row is left out. "Not evaluated" is information and stays. */
function isShown(summary: ReviewSummary, category: ReviewCategory): boolean {
  return !summary.supported[category] || summary.w.counts[category] + summary.b.counts[category] > 0
}

interface ClassificationTableProps {
  summary: ReviewSummary
  reviewed: { color: Color; player: ImportedPlayer }
  opponent: { color: Color; player: ImportedPlayer }
  selection: Selection | null
  onSelect: (color: Color, category: ReviewCategory) => void
  /** The game's result, shown in the free corner beside the players. */
  result?: ReactNode
}

export function ClassificationTable({ summary, reviewed, opponent, selection, onSelect, result }: ClassificationTableProps) {
  const { m } = useI18n()
  const columns = [reviewed, opponent] as const

  return (
    <div role="table" aria-label={m.review.summary.tableLabel} data-testid="classification-table" className="text-sm">
      {/* Player header: avatar + name directly above each count column. */}
      <div role="row" className={`${TABLE_GRID} pb-1`}>
        <div role="columnheader" className="min-w-0 ps-2">
          <span className="sr-only">{m.review.summary.classification}</span>
          {result}
        </div>
        {columns.map((column, index) => (
          <div
            key={column.color}
            role="columnheader"
            data-testid={index === 0 ? 'header-reviewed' : 'header-opponent'}
            style={{ gridColumn: index === 0 ? 2 : 4 }}
            className="flex min-w-0 flex-col items-center gap-1.5 px-1"
          >
            <Avatar name={column.player.username} size={36} />
            <span className="w-full truncate text-center text-xs font-semibold" dir="ltr" title={column.player.username}>
              {column.player.username}
            </span>
          </div>
        ))}
      </div>

      {/* Accuracy row. */}
      <div role="row" className={`${TABLE_GRID} py-1`}>
        <span role="rowheader" className="ps-2 text-sm font-semibold" title={m.review.summary.accuracyNote}>
          {m.review.summary.accuracy}
        </span>
        {columns.map((column, index) => {
          const accuracy = summary[column.color].accuracy
          return (
            <span
              key={column.color}
              role="cell"
              style={{ gridColumn: index === 0 ? 2 : 4 }}
              className="flex justify-center py-1"
            >
              <AccuracyRing value={accuracy} unavailable={m.review.summary.accuracyUnavailable} testId={index === 0 ? 'accuracy-reviewed' : 'accuracy-opponent'} />
            </span>
          )
        })}
      </div>

      <div className="glass-rule my-2" />

      {REVIEW_CATEGORIES.filter((category) => isShown(summary, category)).map((category) => {
        const kind = badgeKindOf(category)
        const label = m.review.summary.categories[category]
        const color = CLASSIFICATION_BADGES[kind].background
        return (
          <div key={category} role="row" data-testid={`row-${category}`} className={`${TABLE_GRID} h-9 max-lg:h-11`} style={{ '--badge': color } as CSSProperties}>
            <span role="rowheader" className="truncate ps-2 text-sm text-fg-muted">
              {label}
            </span>
            <Count summary={summary} selection={selection} onSelect={onSelect} category={category} column={reviewed} index={0} />
            <span role="cell" className="flex justify-center" data-testid="row-icon">
              <MoveClassificationBadge kind={kind} label={label} size={22} />
            </span>
            <Count summary={summary} selection={selection} onSelect={onSelect} category={category} column={opponent} index={1} />
          </div>
        )
      })}
    </div>
  )
}

interface CountProps {
  summary: ReviewSummary
  selection: Selection | null
  onSelect: (color: Color, category: ReviewCategory) => void
  category: ReviewCategory
  column: { color: Color; player: ImportedPlayer }
  index: number
}

/** One count cell: a button when nonzero, plain muted text when zero, "not evaluated" when unsupported. */
function Count({ summary, selection, onSelect, category, column, index }: CountProps) {
  const { m } = useI18n()
  const count = summary[column.color].counts[category]
  const supported = summary.supported[category]
  const label = m.review.summary.categories[category]
  const active = selection !== null && selection.color === column.color && selection.category === category
  const gridColumn = index === 0 ? 2 : 4
  if (!supported) {
    return (
      <span role="cell" style={{ gridColumn }} className="mx-1 text-center text-fg-subtle" title={m.review.summary.notEvaluatedTitle} data-testid={`count-${column.color}-${category}`} data-supported="false">
        {m.review.summary.notEvaluated}
      </span>
    )
  }
  if (count === 0) {
    return (
      <span
        role="cell"
        aria-label={m.review.summary.countZeroAria(label, column.player.username)}
        aria-disabled="true"
        style={{ gridColumn }}
        data-testid={`count-${column.color}-${category}`}
        className="mx-1 text-center text-base tabular-nums text-fg-subtle/60"
      >
        0
      </span>
    )
  }
  return (
    <span role="cell" style={{ gridColumn }} className="mx-1 flex justify-center">
      <button
        type="button"
        onClick={() => onSelect(column.color, category)}
        aria-label={m.review.summary.countAria(count, label, column.player.username)}
        aria-pressed={active}
        data-testid={`count-${column.color}-${category}`}
        className={`count-badge h-8 min-w-12 rounded-full px-3 text-center text-base font-bold tabular-nums transition-colors max-lg:h-11 ${active ? 'is-active' : ''}`}
      >
        {count}
      </button>
    </span>
  )
}

/** Accuracy gauge. The number stays real text for tests and screen readers. */
function AccuracyRing({ value, unavailable, testId }: { value: number | null; unavailable: string; testId: string }) {
  const color = value === null ? 'var(--color-line)' : value >= 75 ? 'var(--color-success)' : value >= 55 ? 'var(--color-warning)' : 'var(--color-danger)'
  return (
    <Ring value={value ?? 0} size={68} color={color}>
      <span data-testid={testId} className={`relative tabular-nums ${value === null ? 'text-xs text-fg-subtle' : 'text-lg font-semibold'}`}>
        {value === null ? unavailable : value.toFixed(1)}
      </span>
    </Ring>
  )
}
