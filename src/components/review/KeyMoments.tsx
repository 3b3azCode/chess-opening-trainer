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
    <section className="mt-3 border-t border-fg/10 pt-3" data-testid="key-moments">
      <h3 className="px-2 text-sm font-semibold">{m.review.summary.keyMoments}</h3>
      <ul className="mt-1">
        {moments.map((move, index) => {
          const label = m.review.summary.categories[move.category]
          return (
            <li key={move.ply} className="animate-fade-up" style={{ animationDelay: `${index * 70}ms` }}>
              <button
                type="button"
                onClick={() => onOpen(move.ply)}
                aria-label={m.review.summary.keyMomentOpen(move.san)}
                className="flex h-10 w-full items-center gap-2.5 rounded-md px-2 text-start text-sm transition-colors hover:bg-fg/[0.06] max-lg:h-11"
              >
                <MoveClassificationBadge kind={badgeKindOf(move.category)} label={label} size={22} />
                <span className="font-semibold" dir="ltr">
                  {move.moveNumber}
                  {move.color === 'w' ? '. ' : '… '}
                  {move.san}
                </span>
                <span className="min-w-0 truncate text-xs text-fg-subtle">{label}</span>
                {move.evalAfter !== null && (
                  // The margin sits outside the left-to-right score, so it follows the page direction.
                  <span className="ms-auto shrink-0 text-xs tabular-nums text-fg-muted">
                    <bdi dir="ltr">
                      {ERRORS.has(move.category) && move.evalBefore !== null ? `${formatScore(move.evalBefore)} → ` : ''}
                      {formatScore(move.evalAfter)}
                    </bdi>
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
