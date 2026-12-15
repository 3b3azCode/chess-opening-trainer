import { Brain } from 'lucide-react'
import { useMemo } from 'react'
import { IconTile } from '@/components/ui/IconTile'
import { featureTint } from '@/app/feature-colors'
import { planQueue } from '@/features/training/reviewQueue'
import type { QueueKind } from '@/features/training/reviewQueue'
import { useI18n } from '@/i18n'
import type { RepertoireService } from '@/openings/repertoire.service'
import { useProgressStore } from '@/stores/progress.store'

interface ReviewQueuePanelProps {
  readonly repertoire: RepertoireService
  readonly onStart: (kind: QueueKind) => void
}

/**
 * One line above the Practice setup when something waits for review: Smart Practice, and Mistake
 * Review when there are open mistakes. Counts come from the saved progress of the whole opening,
 * so the line stays put while the form below changes. With nothing waiting it is not there at all.
 */
export function ReviewQueuePanel({ repertoire, onStart }: ReviewQueuePanelProps) {
  const { m } = useI18n()
  const cards = useProgressStore((state) => state.progress.cards)
  const [smart, mistakes] = useMemo(() => {
    const now = Date.now()
    return (['smart', 'mistakes'] as const).map((kind) => planQueue(kind, repertoire, { kind: 'all' }, cards, now).available) as [number, number]
  }, [repertoire, cards])
  const q = m.training.queue
  if (smart === 0 && mistakes === 0) return null

  return (
    <section aria-labelledby="review-queue-title" data-testid="review-queue" className="flex animate-fade-up flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-panel px-5 py-4 shadow-sm sm:px-6">
      <IconTile icon={Brain} size="md" tint={featureTint('/practice')} />
      <h2 id="review-queue-title" className="min-w-0 flex-1 text-base font-bold">
        {smart > 0 ? q.toReview(smart) : q.toFix(mistakes)}
      </h2>
      <div className="flex gap-2 max-sm:w-full">
        {mistakes > 0 && (
          <button type="button" onClick={() => onStart('mistakes')} className={`${BUTTON} border-line hover:bg-elevated`}>
            {q.fix(mistakes)}
          </button>
        )}
        {smart > 0 && (
          <button type="button" onClick={() => onStart('smart')} className={`${BUTTON} border-fg-subtle/40 bg-fg/8 text-fg hover:bg-fg/8`}>
            {q.review}
          </button>
        )}
      </div>
    </section>
  )
}

const BUTTON = 'flex min-h-11 items-center justify-center rounded-xl border px-4 text-sm font-bold transition-colors max-sm:flex-1'
