import { useI18n } from '@/i18n'
import type { EngineQuality } from '@/training/move-classification.types'
import type { SessionStats } from '@/training/session-summary.service'
import { MoveClassificationBadge } from './MoveClassificationBadge'

/** Engine quality categories the Phase 5 heuristics can assign (reserved ones are never shown). */
const SHOWN_QUALITIES: readonly EngineQuality[] = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']

interface SessionStatsViewProps {
  stats: SessionStats
  engineFeedback: boolean
  /** Compact: live panel. Full: session summary. */
  variant?: 'compact' | 'full'
}

/**
 * Session statistics. Recall accuracy (repertoire knowledge), completion and engine move quality
 * are three separate measures and are never merged into one score.
 */
export function SessionStatsView({ stats, engineFeedback, variant = 'compact' }: SessionStatsViewProps) {
  const { m } = useI18n()
  const t = m.training.stats
  const percent = (value: number | null): string => (value === null ? t.none : `${Math.round(value * 100)}%`)
  const items: [string, string][] = [
    [t.positions, String(stats.positions)],
    [t.firstTry, String(stats.firstAttemptCorrect)],
    [t.wrongAttempts, String(stats.incorrectAttempts)],
    [t.hints, String(stats.hintsUsed)],
    [t.revealed, String(stats.revealed)],
    [t.rounds, t.roundsValue(stats.roundsCompleted, stats.targetRounds)],
  ]
  if (variant === 'full') {
    items.push(
      [t.attempts, String(stats.attempts)],
      [t.alternatives, String(stats.acceptedAlternatives)],
      [t.outside, String(stats.outsideRepertoire)],
      [t.knownMistakes, String(stats.knownMistakes)],
      [t.completion, percent(stats.completion)],
      [t.duration, t.durationValue(stats.durationMs)],
    )
  }
  return (
    <section aria-label={t.heading} className="flex flex-col gap-3 px-4 py-3 text-sm" data-testid="session-stats">
      <div className="flex items-baseline justify-between gap-2" title={t.recallNote}>
        <span className="font-semibold">{t.recall}</span>
        <span className="text-xl font-bold tabular-nums" data-testid="recall-accuracy">
          {percent(stats.recallAccuracy)}
        </span>
      </div>
      {variant === 'full' && <p className="-mt-2 text-xs text-fg-subtle">{t.recallNote}</p>}
      <dl className={`grid gap-x-4 gap-y-1 ${variant === 'full' ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
        {items.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2 border-b border-line/50 py-0.5">
            <dt className="text-fg-subtle">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-fg-subtle">{t.engineHeading}</p>
        {!engineFeedback ? (
          <p className="mt-1 text-xs text-fg-subtle">{t.engineOff}</p>
        ) : stats.engineClassified === 0 && stats.enginePending === 0 ? (
          <p className="mt-1 text-xs text-fg-subtle">{t.engineNone}</p>
        ) : (
          <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1.5" data-testid="engine-quality">
            {SHOWN_QUALITIES.filter((quality) => stats.engineQuality[quality] > 0).map((quality) => (
              <li key={quality} className="flex items-center gap-1.5 text-xs">
                <MoveClassificationBadge kind={quality} label={m.training.badges[quality]} size={16} />
                <span>
                  {m.training.badges[quality]} <b className="tabular-nums">{stats.engineQuality[quality]}</b>
                </span>
              </li>
            ))}
            {stats.enginePending > 0 && <li className="text-xs text-fg-subtle">{t.enginePending(stats.enginePending)}</li>}
          </ul>
        )}
      </div>
    </section>
  )
}
