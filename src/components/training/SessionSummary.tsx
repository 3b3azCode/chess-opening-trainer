import { ArrowLeft, BookOpen, ChevronRight, GraduationCap, Microscope, RotateCcw, Shuffle, Target } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { SessionStats } from '@/training/session-summary.service'
import type { TrainingState } from '@/training/training.types'
import { SessionStatsView } from './SessionStatsView'
import { explorerPath } from '@/components/openings/labels'
import { useProgressStore } from '@/stores/progress.store'
import { learnedCount, lineStages, nextUnlearnedLine, stageCounts } from '@/training/next-step'
import { nextVariationOf } from '@/components/openings/opening-view.utils'
import { LineCompleteCard, VariationCompleteCard } from './CompletionCards'
import { stageOfMode } from '@/training/stages'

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
  const progress = useProgressStore((s) => s.progress)
  // Next steps: after Train, learn the next unlearned line first (never jump into new material).
  const stage = stageOfMode(state.config.mode)
  const { scope } = state.config
  const line = state.targetLine
  const variationId = line?.variationId ?? (scope.kind === 'variation' ? scope.variationId : null)
  const opening = repertoire.opening
  const nextLearn = stage === null || variationId === null ? null : nextUnlearnedLine(repertoire, progress, variationId, line?.id ?? null)
  const allLearned = variationId !== null && nextLearn === null && (() => {
    const count = learnedCount(repertoire, progress, variationId)
    return count.total > 0 && count.learned === count.total
  })()
  const learnHere = variationId === null ? null : explorerPath(opening.id, variationId, line?.id)
  const learnNextLink =
    nextLearn === null ? null : (
      <SummaryLink to={explorerPath(opening.id, nextLearn.variationId, nextLearn.id)} primary={stage === 'train'} icon={<SmoothIcon icon={BookOpen} className="size-4" />} testId="summary-learn-next">
        <span className="truncate">{stage === 'train' ? t.learnNextNamed(content.lineName(nextLearn)) : t.learnNext}</span>
      </SummaryLink>
    )
  const retryLabel = stage === 'practice' ? t.retryPractice : t.retry
  // Completion cards: only when this session really reached the end (not ended early) and the
  // stage is recorded in progress; the variation card only when every line of it is done.
  const finishedHere = state.completion !== null && state.completion !== 'user-ended'
  const lineDone = stage !== null && line !== null && finishedHere ? lineStages(progress, opening.id, line.id) : null
  const counts = stage !== null && variationId !== null && finishedHere ? stageCounts(repertoire, progress, variationId) : null
  const variationDone = stage !== null && counts !== null && counts.total > 0 && counts[stage] === counts.total
  const variationRecord = variationId === null ? null : repertoire.getVariation(variationId)
  const nextVariation = variationId === null ? null : nextVariationOf(repertoire, variationId)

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
      {(variationDone || (lineDone !== null && stage !== null && lineDone[stage])) && (
        <div className="flex flex-col gap-3 px-4 pt-3" data-testid="summary-completion">
          {variationDone && counts !== null && stage !== null && variationRecord !== null && (
            <VariationCompleteCard stage={stage} variationName={content.variationName(variationRecord)} counts={counts}>
              <div className="grid grid-cols-1 gap-2">
                {stage === 'train' && actions.onPracticeThis !== null && (
                  <button
                    type="button"
                    onClick={actions.onPracticeThis}
                    className="flex h-10 items-center justify-center gap-2 rounded-md bg-secondary/20 px-3 text-sm font-bold text-secondary transition-colors hover:bg-secondary/30"
                  >
                    <SmoothIcon icon={Target} className="size-4" /> {m.completion.practiceVariation}
                  </button>
                )}
                {nextVariation !== null && (
                  <SummaryLink to={explorerPath(opening.id, nextVariation.id)} icon={<SmoothIcon icon={BookOpen} className="size-4" />} testId="summary-next-variation">
                    {m.completion.learnNextVariation}
                  </SummaryLink>
                )}
              </div>
            </VariationCompleteCard>
          )}
          {lineDone !== null && line !== null && stage !== null && lineDone[stage] && (
            <LineCompleteCard
              stage={stage}
              lineName={content.lineName(line)}
              done={lineDone}
              next={nextLearn === null || variationDone ? null : content.lineName(nextLearn)}
            />
          )}
        </div>
      )}
      {stage === 'train' && allLearned && !variationDone && <p className="px-4 text-sm text-fg-muted" data-testid="summary-all-learned">{t.allLearned}</p>}
      <div className="grid grid-cols-1 gap-2 px-4 py-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" data-testid="summary-actions">
        {/* One primary action: after Train the next line to learn (else the whole variation from
            memory); otherwise this session again. */}
        {stage === 'train' && learnNextLink}
        {stage === 'train' && nextLearn === null && actions.onPracticeThis !== null && (
          <SummaryButton primary onClick={actions.onPracticeThis} icon={<SmoothIcon icon={Target} className="size-4" />}>
            {t.practiceVariation}
          </SummaryButton>
        )}
        <SummaryButton
          primary={stage !== 'train' || (nextLearn === null && actions.onPracticeThis === null)}
          onClick={actions.onRetry}
          icon={<SmoothIcon icon={stage === 'practice' ? Target : RotateCcw} className="size-4" />}
        >
          {retryLabel}
        </SummaryButton>
        {learnHere !== null && stage !== null && (
          <SummaryLink to={learnHere} icon={<SmoothIcon icon={stage === 'train' ? ArrowLeft : GraduationCap} className="size-4 rtl:-scale-x-100" />} testId="summary-back-to-learn">
            {stage === 'train' ? t.backToLearn : t.reviewLine}
          </SummaryLink>
        )}
        {stage !== 'train' && learnNextLink}
        {state.config.mode !== 'learn' && (
          <SummaryButton onClick={actions.onReview ?? undefined} disabled={actions.onReview === null} icon={<SmoothIcon icon={Target} className="size-4" />}>
            {actions.onReview === null ? t.noMistakes : t.review(actions.reviewCount)}
          </SummaryButton>
        )}
        {actions.onPracticeThis !== null && !(stage === 'train' && nextLearn === null) && (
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
        <SummaryLink to={`/openings/${opening.id}`} icon={<SmoothIcon icon={BookOpen} className="size-4" />} trailing={<SmoothIcon icon={ChevronRight} className="size-4 rtl:-scale-x-100" />}>
          {t.library}
        </SummaryLink>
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
      className={`flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 max-lg:h-11 ${
        primary ? 'col-span-full bg-accent text-on-accent hover:bg-accent-hover' : 'bg-elevated text-fg-muted hover:bg-line hover:text-fg'
      }`}
    >
      {icon}
      {children}
    </button>
  )
}

function SummaryLink({ to, primary = false, icon, trailing, testId, children }: { to: string; primary?: boolean; icon: ReactNode; trailing?: ReactNode; testId?: string; children: ReactNode }) {
  // The primary action and the way back to the overview take a whole row.
  return (
    <Link
      to={to}
      data-testid={testId}
      className={`flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors max-lg:h-11 ${
        primary ? 'col-span-full bg-accent text-on-accent hover:bg-accent-hover' : 'bg-elevated text-fg-muted hover:bg-line hover:text-fg'
      } ${trailing !== undefined ? 'col-span-full' : ''}`}
    >
      {icon}
      {children}
      {trailing}
    </Link>
  )
}
