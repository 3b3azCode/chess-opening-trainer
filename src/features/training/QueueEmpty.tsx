import { CalendarCheck } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { trainingPath } from '@/components/openings/labels'
import { useI18n } from '@/i18n'
import { relativeTime } from '@/i18n/relative-time'
import { cardsOf } from '@/progress'
import { useProgressStore } from '@/stores/progress.store'
import type { QueueKind } from './reviewQueue'

interface QueueEmptyProps {
  readonly kind: QueueKind
  readonly openingId: string
  readonly onSetup: () => void
}

/** Shown when a Smart Practice / Mistake Review link is opened with nothing waiting. */
export function QueueEmpty({ kind, openingId, onSetup }: QueueEmptyProps) {
  const { m, locale } = useI18n()
  const q = m.training.queue
  const cards = useProgressStore((state) => state.progress.cards)
  const { message, nextDue } = useMemo(() => {
    const now = Date.now()
    const own = cardsOf(cards, openingId)
    if (own.length === 0) return { message: q.noProgress, nextDue: null }
    if (kind === 'mistakes') return { message: q.emptyMistakes, nextDue: null }
    const next = Math.min(...own.map((card) => card.srs.dueAt))
    return { message: q.emptySmart, nextDue: next > now ? q.nextDue(relativeTime(locale, next, now)) : null }
  }, [cards, openingId, kind, q, locale])

  return (
    <div className="mx-auto flex max-w-lg animate-fade-up flex-col items-center gap-4 p-8 text-center" data-testid="queue-empty">
      <span className="grid size-14 place-items-center rounded-2xl bg-secondary/15 text-secondary">
        <SmoothIcon icon={CalendarCheck} className="size-7" />
      </span>
      <div>
        <p className="text-sm font-semibold text-fg-muted">{kind === 'smart' ? q.smart : q.mistakes}</p>
        <h1 className="mt-1 text-2xl font-extrabold">{q.emptyTitle}</h1>
        <p className="mt-2 text-fg-muted" role="status">
          {message}
          {nextDue !== null && ` ${nextDue}`}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onSetup} className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-on-accent transition hover:bg-accent-hover">
          {q.backToSetup}
        </button>
        <Link to={trainingPath('learn', openingId, 'all', { run: false })} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold transition hover:bg-elevated">
          {q.learnInstead}
        </Link>
      </div>
    </div>
  )
}
