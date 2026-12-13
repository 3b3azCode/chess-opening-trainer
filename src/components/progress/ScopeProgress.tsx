import { useI18n } from '@/i18n'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { ScopeSelection } from '@/training/training.types'
import { MasteryBar } from './MasteryBar'
import { percent } from './chart.utils'
import { useScopeProgress } from './useScopeProgress'

interface ScopeProgressProps {
  repertoire: RepertoireService
  scope: ScopeSelection
  /** Accessible name of the scope (opening or variation name). */
  name: string
  /** `compact`: bar + percent + due badge, for cards. `full`: adds counts. `text`: the count only, for the training setup. */
  variant?: 'compact' | 'full' | 'text'
  /** Learn setup: show studied lines instead of the due count. */
  showLines?: boolean
  className?: string
}

/**
 * Quiet progress indicator for library cards, the opening page and the training setup.
 * Compact: renders nothing until a position of the scope was practised (no empty bars on every card).
 * Full and text: say "not practised yet" instead, so they always tell where the trainee stands.
 */
export function ScopeProgress({ repertoire, scope, name, variant = 'compact', showLines = false, className = '' }: ScopeProgressProps) {
  const { m } = useI18n()
  const p = m.progress
  const { summary, lines, linesLearned } = useScopeProgress(repertoire, scope)
  const practised = summary.seen > 0 || (showLines && linesLearned > 0)
  if (!practised && variant === 'compact') return null
  const value = percent(summary.mastery)

  const counts = showLines ? p.indicator.linesLearned(linesLearned, lines) : p.practised(summary.seen, summary.total)
  if (!practised || variant === 'text') {
    return (
      <p data-testid="scope-progress" data-state={practised ? undefined : 'new'} className={`text-sm text-fg-muted ${className}`}>
        {practised ? counts : p.indicator.none}
      </p>
    )
  }

  return (
    <div data-testid="scope-progress" className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-[11px] font-semibold text-fg-subtle">{p.indicator.label}</span>
        <MasteryBar summary={summary} size="sm" label={p.masteryOf(name, value)} />
        <span className="shrink-0 text-xs font-bold tabular-nums text-fg-muted" data-testid="scope-progress-value">
          {value}%
        </span>
        {!showLines && summary.due > 0 && (
          <span className="shrink-0 rounded-full bg-warning/15 px-1.5 py-px text-[10px] font-bold text-warning" data-testid="scope-progress-due">
            {p.due(summary.due)}
          </span>
        )}
      </div>
      {variant === 'full' && <p className="text-xs text-fg-subtle">{counts}</p>}
    </div>
  )
}
