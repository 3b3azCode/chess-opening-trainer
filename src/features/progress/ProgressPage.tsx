import { CalendarClock, Flame, Target, Trophy } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { trainingPath } from '@/components/openings/labels'
import { ActivityChart } from '@/components/progress/ActivityChart'
import { OpeningMasteryPanel } from '@/components/progress/OpeningMasteryPanel'
import { RecallTrendChart } from '@/components/progress/RecallTrendChart'
import { Recommendations } from '@/components/progress/Recommendations'
import { percent } from '@/components/progress/chart.utils'
import { PageHeader } from '@/components/ui/PageHeader'
import { useI18n } from '@/i18n'
import { getRepertoire, listOpenings } from '@/openings/repertoire.registry'
import type { RepertoireService } from '@/openings/repertoire.service'
import { activityTimes } from '@/progress/activity-log'
import { useActivityStore } from '@/stores/activity.store'
import { useProgressStore } from '@/stores/progress.store'
import { computeDashboard } from './dashboard'

function StatTile({ icon: Icon, label, value, detail, testId }: { icon: LucideIcon; label: string; value: string; detail: string; testId: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-panel p-4 shadow-sm" data-testid={testId}>
      <span className="flex items-center gap-2 text-xs font-semibold text-fg-muted">
        <Icon className="size-4 text-accent" aria-hidden="true" />
        {label}
      </span>
      <span className="text-3xl font-extrabold tabular-nums leading-tight">{value}</span>
      <span className="truncate text-xs text-fg-subtle">{detail}</span>
    </div>
  )
}

/** /progress: the My Progress dashboard (Phase 7). Everything shown is computed from saved progress. */
export function ProgressPage() {
  const { m } = useI18n()
  const p = m.progress
  const progress = useProgressStore((state) => state.progress)
  const repertoires = useMemo(
    () => listOpenings().flatMap((opening) => {
      const repertoire = getRepertoire(opening.id)
      return repertoire === null ? [] : [repertoire]
    }) as RepertoireService[],
    [],
  )
  const activity = useActivityStore((state) => state.log)
  const dashboard = useMemo(() => computeDashboard(progress, repertoires, Date.now(), activityTimes(activity)), [progress, repertoires, activity])
  const firstOpening = repertoires[0]?.opening.id ?? ''

  const header = (
    <PageHeader icon="progress" title={p.title} subtitle={p.subtitle} />
  )

  if (!dashboard.hasActivity) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        {header}
        <section className="flex flex-col items-center gap-4 rounded-2xl border border-line bg-panel p-8 text-center shadow-sm" data-testid="progress-empty">
          <h2 className="text-xl font-bold">{p.emptyTitle}</h2>
          <p className="max-w-lg text-fg-muted">{p.emptyBody}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link to={trainingPath('learn', firstOpening, 'all', { run: false })} className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-on-accent transition hover:bg-accent-hover">
              {p.emptyLearn}
            </Link>
            <Link to={trainingPath('practice', firstOpening, 'all', { run: false })} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold transition hover:bg-elevated">
              {p.emptyPractice}
            </Link>
          </div>
        </section>
      </div>
    )
  }

  const { totals, openings } = dashboard
  const due = openings.reduce((sum, opening) => sum + opening.dueNow, 0)
  const weak = openings.reduce((sum, opening) => sum + opening.weak, 0)
  const mastered = openings.reduce((sum, opening) => sum + opening.summary.mastered, 0)
  const positions = openings.reduce((sum, opening) => sum + opening.summary.total, 0)
  const minutes = Math.round(totals.durationMs / 60_000)

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
      {header}

      <section aria-label={p.title} className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Flame} testId="tile-streak" label={p.tileStreak} value={String(totals.currentStreak)} detail={p.tileStreakDetail(totals.longestStreak)} />
        <StatTile
          icon={Target}
          testId="tile-recall"
          label={p.tileRecall}
          value={totals.recall === null ? '—' : `${percent(totals.recall)}%`}
          detail={p.tileRecallDetail(totals.firstTry, totals.positions)}
        />
        <StatTile icon={CalendarClock} testId="tile-due" label={p.tileDue} value={String(due)} detail={p.tileDueDetail(weak)} />
        <StatTile icon={Trophy} testId="tile-mastered" label={p.tileMastered} value={String(mastered)} detail={p.tileMasteredDetail(positions)} />
      </section>
      <p className="-mt-3 text-xs text-fg-subtle">{p.totals(totals.sessions, m.home.duration(Math.floor(minutes / 60), minutes % 60))}</p>

      <Recommendations items={dashboard.recommendations} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ActivityChart days={dashboard.daily} />
        <RecallTrendChart points={dashboard.trend} />
      </div>

      <section aria-labelledby="mastery-title" className="flex flex-col gap-3">
        <h2 id="mastery-title" className="text-lg font-bold">{p.masteryTitle}</h2>
        {openings.map((opening) => (
          <OpeningMasteryPanel key={opening.openingId} mastery={opening} />
        ))}
      </section>
    </div>
  )
}
