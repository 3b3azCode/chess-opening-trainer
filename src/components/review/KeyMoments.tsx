import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import { formatScore } from '@/engine'
import { useI18n } from '@/i18n'
import { badgeKindOf } from '@/review/badges'
import type { ReviewResult } from '@/review/review.types'
import { pickKeyMoments } from '@/features/review/keyMoments'

/** For errors the swing tells the story; for good moves the resulting evaluation is enough. */
const ERRORS = new Set(['blunder', 'miss', 'mistake'])

interface KeyMomentsProps {
  result: ReviewResult
  onOpen: (ply: number) => void
}

export function KeyMoments({ result, onOpen }: KeyMomentsProps) {
  const { m } = useI18n()
  const moments = pickKeyMoments(result)
  if (moments.length === 0) return null
  return (
    <section className="rounded-lg border border-line bg-panel p-3" data-testid="key-moments">
      <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-fg-subtle">{m.review.summary.keyMoments}</h3>
      <ul className="mt-2 grid grid-cols-2 gap-2">
        {moments.map((move, index) => {
          const label = m.review.summary.categories[move.category]
          return (
            <li key={move.ply} className="animate-fade-up" style={{ animationDelay: `${index * 70}ms` }}>
              <button
                type="button"
                onClick={() => onOpen(move.ply)}
                aria-label={m.review.summary.keyMomentOpen(move.san)}
                className="flex w-full flex-col gap-1.5 rounded-md border border-line bg-app/40 p-2.5 text-start transition-colors hover:border-fg-subtle hover:bg-elevated"
              >
                <span className="flex items-center gap-2">
                  <MoveClassificationBadge kind={badgeKindOf(move.category)} label={label} size={20} />
                  <span className="font-bold" dir="ltr">
                    {move.moveNumber}
                    {move.color === 'w' ? '. ' : '… '}
                    {move.san}
                  </span>
                </span>
                <span className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-fg-muted">{label}</span>
                  {move.evalAfter !== null && (
                    <span className="tabular-nums text-fg-subtle" dir="ltr">
                      {ERRORS.has(move.category) && move.evalBefore !== null ? `${formatScore(move.evalBefore)} → ` : ''}
                      {formatScore(move.evalAfter)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
