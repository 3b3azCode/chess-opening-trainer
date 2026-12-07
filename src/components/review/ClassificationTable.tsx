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

/**
 * ONE shared grid for the player headers and every classification row, so usernames, avatars,
 * accuracy and counts always line up:
 *   [ classification name | reviewed player's count | ONE shared icon | opponent's count ]
 */
export const TABLE_GRID = 'grid grid-cols-[minmax(0,1fr)_6rem_1.75rem_6rem] items-center'

interface ClassificationTableProps {
  summary: ReviewSummary
  reviewed: { color: Color; player: ImportedPlayer }
  opponent: { color: Color; player: ImportedPlayer }
  selection: Selection | null
  onSelect: (color: Color, category: ReviewCategory) => void
}

export function ClassificationTable({ summary, reviewed, opponent, selection, onSelect }: ClassificationTableProps) {
  const { m } = useI18n()
  const columns = [reviewed, opponent] as const

  return (
    <div role="table" aria-label={m.review.summary.tableLabel} data-testid="classification-table" className="text-sm">
      {/* Player header: avatar + name directly above each count column. */}
      <div role="row" className={`${TABLE_GRID} pb-1`}>
        <span role="columnheader" className="sr-only">
          {m.review.summary.classification}
        </span>
        {columns.map((column, index) => (
          <div
            key={column.color}
            role="columnheader"
            data-testid={index === 0 ? 'header-reviewed' : 'header-opponent'}
            style={{ gridColumn: index === 0 ? 2 : 4 }}
            className="flex min-w-0 flex-col items-center gap-1 px-1"
          >
            <Avatar name={column.player.username} size={32} />
            <span className="w-full truncate text-center text-xs font-semibold" dir="ltr" title={column.player.username}>
              {column.player.username}
            </span>
          </div>
        ))}
      </div>

      {/* Accuracy row. */}
      <div role="row" className={`${TABLE_GRID} py-1`}>
        <span role="rowheader" className="text-xs font-semibold text-fg-muted" title={m.review.summary.accuracyNote}>
          {m.review.summary.accuracy}
        </span>
        {columns.map((column, index) => {
          const accuracy = summary[column.color].accuracy
          return (
            <span
              key={column.color}
              role="cell"
              data-testid={index === 0 ? 'accuracy-reviewed' : 'accuracy-opponent'}
              style={{ gridColumn: index === 0 ? 2 : 4 }}
              className={`mx-1 rounded-md px-1 py-1.5 text-center text-sm font-bold tabular-nums shadow-sm ${column.color === 'w' ? 'bg-[#f0f0f0] text-[#312e2b]' : 'bg-[#403d39] text-[#f0f0f0]'}`}
            >
              {accuracy === null ? m.review.summary.accuracyUnavailable : `${accuracy.toFixed(1)}`}
            </span>
          )
        })}
      </div>

      <div className="my-2 border-t border-line/70" />

      {REVIEW_CATEGORIES.map((category) => {
        const kind = badgeKindOf(category)
        const label = m.review.summary.categories[category]
        const color = CLASSIFICATION_BADGES[kind].background
        return (
          <div key={category} role="row" data-testid={`row-${category}`} className={`${TABLE_GRID} h-9 rounded-md transition-colors hover:bg-fg/[0.03]`}>
            <span role="rowheader" className="truncate ps-2 text-[13px] font-semibold" style={{ color }}>
              {label}
            </span>
            <Count summary={summary} selection={selection} onSelect={onSelect} category={category} column={reviewed} index={0} />
            <span role="cell" className="flex justify-center" data-testid="row-icon">
              <MoveClassificationBadge kind={kind} label={label} size={20} />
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
        className="mx-1 text-center tabular-nums text-fg-subtle"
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
        className={`min-w-10 rounded-md px-2 py-0.5 text-center font-bold tabular-nums transition-colors ${
          active ? 'bg-accent text-on-accent' : 'bg-fg/5 text-fg hover:bg-fg/10'
        }`}
      >
        {count}
      </button>
    </span>
  )
}
