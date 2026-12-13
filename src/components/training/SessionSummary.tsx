import { BookOpen, ChevronRight, Microscope, RotateCcw, Shuffle, Target } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { SessionStats } from '@/training/session-summary.service'
import type { TrainingState } from '@/training/training.types'
import { SessionStatsView } from './SessionStatsView'

export interface SummaryActions {
  onRetry: () => void
  /** null: no mistakes to review. */
  onReview: (() => void) | null
  reviewCount: number
  /** Learn: practice the lesson's variation. */
  onPracticeThis: (() => void) | null
  onAnother: () => void
  onAnalysis: () => void
}

interface SessionSummaryProps {
  repertoire: RepertoireService
  state: TrainingState
  stats: SessionStats
  actions: SummaryActions
  /** The result was written to local session history. */
  saved: boolean
}

/** End-of-session summary with real statistics and the follow-up actions. */
export function SessionSummary({ repertoire, state, stats, actions, saved }: SessionSummaryProps) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const t = m.training.summary
  const variations = stats.completedVariationIds
    .map((id) => repertoire.getVariation(id))
    .filter((variation) => variation !== null)

  return (
    <section aria-label={t.heading} className="flex flex-col border-b border-line" data-testid="session-summary">
      <header className="px-4 pt-3">
        <h2 className="text-base font-bold">{t.heading}</h2>
        {state.completion !== null && <p className="text-sm text-fg-muted">{t.reasons[state.completion]}</p>}
      </header>
      {state.config.mode !== 'learn' && <SessionStatsView stats={stats} engineFeedback={state.config.engineFeedback} variant="full" />}
      {variations.length > 0 && (
        <div className="px-4 pb-2 text-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-fg-subtle">{t.variationsDone}</p>
          <p className="mt-0.5 text-fg-muted">{variations.map((variation) => content.variationName(variation)).join(' · ')}</p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-2 px-4 py-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <SummaryButton primary onClick={actions.onRetry} icon={<SmoothIcon icon={RotateCcw} className="size-4" />}>
          {t.retry}
        </SummaryButton>
        {state.config.mode !== 'learn' && (
          <SummaryButton onClick={actions.onReview ?? undefined} disabled={actions.onReview === null} icon={<SmoothIcon icon={Target} className="size-4" />}>
            {actions.onReview === null ? t.noMistakes : t.review(actions.reviewCount)}
          </SummaryButton>
        )}
        {actions.onPracticeThis !== null && (
          <SummaryButton onClick={actions.onPracticeThis} icon={<SmoothIcon icon={Target} className="size-4" />}>
            {t.practiceThis}
          </SummaryButton>
        )}
        <SummaryButton onClick={actions.onAnother} icon={<SmoothIcon icon={Shuffle} className="size-4" />}>
          {t.another}
        </SummaryButton>
        <SummaryButton onClick={actions.onAnalysis} icon={<SmoothIcon icon={Microscope} className="size-4" />}>
          {t.analysis}
        </SummaryButton>
        <Link
          to={`/openings/${repertoire.opening.id}`}
          className="flex h-9 items-center justify-center gap-1.5 rounded-md bg-elevated px-3 text-sm font-semibold text-fg-muted transition-colors hover:bg-line hover:text-fg"
        >
          <SmoothIcon icon={BookOpen} className="size-4" />
          {t.library}
          <SmoothIcon icon={ChevronRight} className="size-4 rtl:-scale-x-100" />
        </Link>
      </div>
      {saved && <p className="px-4 pb-3 text-xs text-fg-subtle">{t.saved}</p>}
    </section>
  )
}

function SummaryButton({
  onClick,
  disabled = false,
  primary = false,
  icon,
  children,
}: {
  onClick: (() => void) | undefined
  disabled?: boolean
  primary?: boolean
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        primary ? 'bg-accent text-on-accent hover:bg-accent-hover' : 'bg-elevated text-fg-muted hover:bg-line hover:text-fg'
      }`}
    >
      {icon}
      {children}
    </button>
  )
}
