import { Brain, CircleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { planQueue } from '@/features/training/reviewQueue'
import type { QueueKind, QueuePlan } from '@/features/training/reviewQueue'
import { useI18n } from '@/i18n'
import type { Locale } from '@/i18n/locale.store'
import { relativeTime } from '@/i18n/relative-time'
import { cardsOf } from '@/progress'
import type { RepertoireService } from '@/openings/repertoire.service'
import { useProgressStore } from '@/stores/progress.store'
import type { ScopeSelection } from '@/training/training.types'

const ICONS: Record<QueueKind, LucideIcon> = { smart: Brain, mistakes: CircleAlert }

interface ReviewQueuePanelProps {
  readonly repertoire: RepertoireService
  readonly scope: ScopeSelection
  readonly onStart: (kind: QueueKind) => void
}

/**
 * Smart Practice and Mistake Review entry points on the Practice setup. Counts come from the
 * saved progress of the selected opening and scope; a queue with nothing waiting says why
 * instead of offering a button that cannot start.
 */
export function ReviewQueuePanel({ repertoire, scope, onStart }: ReviewQueuePanelProps) {
  const { m, locale } = useI18n()
  const cards = useProgressStore((state) => state.progress.cards)
  const { plans, now } = useMemo(() => {
    const at = Date.now()
    return { now: at, plans: (['smart', 'mistakes'] as const).map((kind) => planQueue(kind, repertoire, scope, cards, at)) }
  }, [repertoire, scope, cards])
  const hasProgress = useMemo(() => cardsOf(cards, repertoire.opening.id).length > 0, [cards, repertoire])
  const q = m.training.queue

  return (
    <section aria-labelledby="review-queue-title" data-testid="review-queue" className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6">
      <div>
        <h2 id="review-queue-title" className="text-base font-bold">{q.title}</h2>
        <p className="mt-0.5 text-sm text-fg-muted">{hasProgress ? q.subtitle : q.noProgress}</p>
      </div>
      {hasProgress && (
        <div className="grid gap-3 sm:grid-cols-2">
          {plans.map((plan) => (
            <QueueCard key={plan.kind} plan={plan} now={now} locale={locale} onStart={() => onStart(plan.kind)} />
          ))}
        </div>
      )}
    </section>
  )
}

function QueueCard({ plan, now, locale, onStart }: { plan: QueuePlan; now: number; locale: Locale; onStart: () => void }) {
  const { m } = useI18n()
  const q = m.training.queue
  const Icon = ICONS[plan.kind]
  const name = plan.kind === 'smart' ? q.smart : q.mistakes
  const ready = plan.items.length > 0
  const details =
    plan.kind === 'smart' ? q.reasons(plan.reasons.relearn, plan.reasons.overdue, plan.reasons.weak) : ''
  const empty = plan.kind === 'smart' ? q.emptySmart : q.emptyMistakes

  return (
    <div data-testid={`queue-${plan.kind}`} className="flex flex-col gap-2 rounded-lg border border-line bg-app/40 p-4">
      <div className="flex items-center gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${ready ? 'bg-accent/15 text-accent' : 'bg-fg/5 text-fg-subtle'}`}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-bold">{name}</h3>
          <p className={`text-sm font-semibold ${ready ? 'text-fg' : 'text-fg-subtle'}`}>{q.waiting(plan.available)}</p>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-fg-muted">{plan.kind === 'smart' ? q.smartDescription : q.mistakesDescription}</p>
      {ready ? (
        <>
          {details !== '' && <p className="text-xs text-fg-subtle">{details}</p>}
          <button
            type="button"
            onClick={onStart}
            aria-label={q.startLabel(name)}
            className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-on-accent transition hover:bg-accent-hover"
          >
            {q.start}
            <span className="font-normal opacity-80">· {q.sessionSize(plan.items.length)}</span>
          </button>
        </>
      ) : (
        <p className="mt-auto text-xs text-fg-subtle" role="status">
          {empty}
          {plan.nextDueAt !== null && ` ${q.nextDue(relativeTime(locale, plan.nextDueAt, now))}`}
        </p>
      )}
    </div>
  )
}
