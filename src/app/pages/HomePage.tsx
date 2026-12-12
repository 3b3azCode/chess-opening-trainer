import { AlertTriangle, ArrowRight, CircleCheckBig, Clock, Flame, Layers, Microscope, RotateCcw, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import { HomeAccountCard } from '@/components/layout/AccountEntry'
import { LinePlayback } from '@/components/openings/LinePlayback'
import { trainingPath } from '@/components/openings/labels'
import { modeLabel } from '@/features/training/reviewQueue'
import { Logo } from '@/components/ui/Logo'
import { computeHomeStats } from '@/features/home/homeStats'
import { useI18n } from '@/i18n'
import { contentText } from '@/i18n/content'
import { keyToFen } from '@/openings/position-key'
import { getAllRepertoires, getRepertoire } from '@/openings/repertoire.registry'
import { createDefaultStorage } from '@/review/review.storage'
import { loadSessionResults } from '@/storage/session-results'
import { useStorageScope } from '@/storage/storage-scope'
import { useDayStreak } from '@/stores/activity.store'
import { defaultTeachingLine, scopeToParam } from '@/training/training.config'
import type { SessionResult } from '@/training/session-summary.service'

/** Sections that make sense as entry points (Home itself and the not-yet-built ones are left out). */
const START_PATHS = ['/openings', '/learn', '/practice', '/play', '/analysis'] as const

type Messages = ReturnType<typeof useI18n>['m']

/** Where "train again" goes for a stored session (same opening, scope and mode). */
function againPath(result: SessionResult): string {
  const scope = scopeToParam(result.scope)
  if (result.mode === 'learn') return trainingPath('learn', result.openingId, scope)
  if (result.reviewSource === 'smart' || result.reviewSource === 'mistakes') return trainingPath('practice', result.openingId, scope, { mode: result.reviewSource })
  return trainingPath('practice', result.openingId, scope, { mode: result.mode === 'drill' ? 'drill' : 'guided' })
}

function scopeName(result: SessionResult, m: Messages, locale: ReturnType<typeof useI18n>['locale']): string {
  const repertoire = getRepertoire(result.openingId)
  const content = contentText(locale, result.openingId)
  if (repertoire === null) return result.openingId
  const opening = content.openingName(repertoire.opening.name)
  if (result.scope.kind === 'variation') {
    const variation = repertoire.getVariation(result.scope.variationId)
    return variation === null ? opening : content.variationName(variation)
  }
  if (result.scope.kind === 'category') {
    const categoryId = result.scope.categoryId
    const category = repertoire.opening.categories.find((item) => item.id === categoryId)
    return category === undefined ? opening : content.categoryName(category)
  }
  return `${opening} · ${m.training.setup.scopeAll}`
}

function useReviewCount(): number | null {
  const [count, setCount] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    createDefaultStorage()
      .count()
      .then((value) => {
        if (alive) setCount(value)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])
  return count
}

export function HomePage() {
  const { m } = useI18n()
  const scope = useStorageScope()
  const stats = useMemo(() => computeHomeStats(loadSessionResults(scope)), [scope])
  const streak = useDayStreak()
  const reviews = useReviewCount()
  const failed = [
    { label: m.home.checkIsolated, ok: window.crossOriginIsolated === true },
    { label: m.home.checkSab, ok: typeof SharedArrayBuffer !== 'undefined' },
    { label: m.home.checkWasm, ok: typeof WebAssembly !== 'undefined' },
    { label: m.home.checkWorkers, ok: typeof Worker !== 'undefined' },
  ].filter((check) => !check.ok)
  const items = NAV_ITEMS.filter((item) => (START_PATHS as readonly string[]).includes(item.path))
  const last = stats?.recent[0]

  return (
    <div className="stagger mx-auto max-w-6xl space-y-8 p-4 sm:p-6 lg:p-10">
      <Hero continueTo={last === undefined ? null : againPath(last)} />
      <HomeAccountCard />

      {failed.length > 0 && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            {m.home.engineWarning} {failed.map((check) => check.label).join(' · ')}
          </p>
        </div>
      )}

      {stats === null ? (
        <section className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-line bg-panel/70 p-6 sm:flex-row sm:items-center" data-testid="home-empty">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
            <Target className="size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold">{m.home.emptyTitle}</h2>
            <p className="mt-1 text-sm text-fg-muted">{m.home.emptyBody}</p>
          </div>
          <Link to="/learn" className="lift inline-flex h-10 shrink-0 items-center gap-2 rounded-md bg-elevated px-4 text-sm font-bold hover:border-accent/50">
            {m.home.emptyCta}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <section aria-labelledby="stats-heading" data-testid="home-stats">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="stats-heading" className="text-lg font-bold">
              {m.home.statsHeading}
            </h2>
            <p className="text-xs text-fg-subtle">{m.home.statsScope(stats.sessions)}</p>
          </div>
          <dl className="stagger mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatTile icon={Flame} tint="#fb923c" label={m.home.statStreak} value={m.home.days(streak.current)} />
            <StatTile icon={Layers} tint="#a78bfa" label={m.home.statSessions} value={String(stats.sessions)} />
            <StatTile icon={Target} tint="#60a5fa" label={m.home.statPositions} value={String(stats.positions)} />
            <StatTile
              icon={CircleCheckBig}
              tint="#81b64c"
              label={m.home.statRecall}
              value={stats.recall === null ? '—' : `${Math.round(stats.recall * 100)}%`}
            />
            <StatTile
              icon={Clock}
              tint="#2dd4bf"
              label={m.home.statTime}
              value={m.home.duration(Math.floor(stats.trainingMs / 3_600_000), Math.round((stats.trainingMs % 3_600_000) / 60_000))}
            />
            <StatTile icon={Microscope} tint="#f472b6" label={m.home.statReviews} value={reviews === null ? '—' : String(reviews)} />
          </dl>

          <h3 className="mt-6 text-sm font-semibold uppercase tracking-wider text-fg-subtle">{m.home.recentHeading}</h3>
          <ul className="stagger mt-3 grid gap-2 md:grid-cols-2">
            {stats.recent.map((result) => (
              <RecentItem key={result.id} result={result} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="start-heading">
        <h2 id="start-heading" className="text-sm font-semibold uppercase tracking-wider text-fg-subtle">
          {m.home.startHeading}
        </h2>
        {/* Six-track grid on wide screens: three cards per row, and a short last row is
            stretched (two halves or one full card) so no empty slot is left. */}
        <ul className="stagger mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {items.map(({ path, image, tint }, index) => {
            const nav = m.nav[path]
            return (
              <li key={path} className={quickActionSpan(index, items.length)}>
                <Link
                  to={path}
                  style={{ '--tint': tint } as React.CSSProperties}
                  className="lift group flex h-full items-start gap-4 rounded-xl border border-line bg-panel p-4 shadow-sm hover:border-[color-mix(in_srgb,var(--tint)_45%,var(--color-line))]"
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--tint)_14%,transparent)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                    <img src={image} alt="" draggable={false} className="size-8" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold">{nav?.label}</span>
                    <span className="mt-1 block text-sm leading-snug text-fg-muted">{nav?.description}</span>
                  </span>
                  <ArrowRight
                    className="mt-1 size-4 shrink-0 text-fg-subtle transition group-hover:translate-x-0.5 group-hover:text-accent rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function Hero({ continueTo }: { continueTo: string | null }) {
  const { m, locale } = useI18n()
  const repertoire = getAllRepertoires()[0]
  const line = repertoire === undefined ? null : defaultTeachingLine(repertoire, { kind: 'all' }, repertoire.opening.trainingSide)
  const lineName = repertoire === undefined || line === null ? '' : contentText(locale, repertoire.opening.id).lineName(line)
  return (
    <header className="hero-surface relative grid items-center gap-8 overflow-hidden rounded-2xl border border-line p-6 shadow-sm sm:p-10 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="relative min-w-0">
        <Logo size={56} />
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">{m.home.title}</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-fg-muted sm:text-lg">{m.home.subtitle}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          {continueTo !== null ? (
            <Link to={continueTo} className="play-start inline-flex h-12 items-center gap-2 rounded-lg bg-accent px-6 text-sm font-bold text-on-accent hover:bg-accent-hover" data-testid="home-continue">
              <RotateCcw className="size-4" aria-hidden="true" /> {m.home.ctaContinue}
            </Link>
          ) : (
            <Link to="/practice" className="play-start inline-flex h-12 items-center gap-2 rounded-lg bg-accent px-6 text-sm font-bold text-on-accent hover:bg-accent-hover">
              <img src="/icons/nav/practice.svg" alt="" className="size-5" /> {m.home.ctaPractice}
            </Link>
          )}
          <Link to="/play" className="lift inline-flex h-12 items-center gap-2 rounded-lg border border-line bg-elevated px-6 text-sm font-bold hover:border-accent/50">
            <img src="/icons/nav/play.svg" alt="" className="size-5" /> {m.home.ctaPlay}
          </Link>
        </div>
      </div>
      {repertoire !== undefined && line !== null && line.plies.length > 0 && (
        <div className="relative mx-auto w-full max-w-72 lg:max-w-none">
          <LinePlayback
            id="home-hero-board"
            startFen={keyToFen(line.plies[0]?.fromKey ?? line.startKey)}
            plies={line.plies}
            orientation={repertoire.opening.trainingSide}
            label={m.home.heroPreviewLabel(lineName)}
          />
          <p className="mt-1 truncate text-center text-xs text-fg-subtle">{m.home.heroPreview(lineName)}</p>
        </div>
      )}
    </header>
  )
}

function StatTile({ icon: Icon, tint, label, value }: { icon: LucideIcon; tint: string; label: string; value: string }) {
  return (
    <div style={{ '--tint': tint } as React.CSSProperties} className="lift group rounded-xl border border-line bg-panel p-4 shadow-sm">
      <dt className="flex items-center gap-2 text-xs font-semibold text-fg-muted">
        <span className="grid size-7 place-items-center rounded-md bg-[color-mix(in_srgb,var(--tint)_16%,transparent)] text-[var(--tint)] transition-transform duration-300 group-hover:scale-110">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 leading-tight">{label}</span>
      </dt>
      <dd className="mt-2 text-2xl font-extrabold tabular-nums">{value}</dd>
    </div>
  )
}

function RecentItem({ result }: { result: SessionResult }) {
  const { m, locale } = useI18n()
  const when = relativeTime(result.endedAt, locale)
  const recall = result.stats.recallAccuracy
  return (
    <li>
      <Link to={againPath(result)} className="lift group flex items-center gap-3 rounded-lg border border-line bg-panel p-3 hover:border-accent/40">
        <img src={result.mode === 'learn' ? '/icons/nav/learn.svg' : '/icons/nav/practice.svg'} alt="" className="size-8 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{scopeName(result, m, locale)}</span>
          <span className="block truncate text-xs text-fg-muted">
            {modeLabel(m, result.mode, result.reviewSource)} · {m.home.positionsCount(result.stats.positions)} · {when}
          </span>
        </span>
        {recall !== null && (
          <span className="shrink-0 rounded-full bg-accent/12 px-2 py-0.5 text-xs font-bold tabular-nums text-accent">{Math.round(recall * 100)}%</span>
        )}
        <span className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-fg-subtle transition-colors group-hover:text-accent sm:flex">
          {m.home.trainAgain}
          <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
        </span>
      </Link>
    </li>
  )
}

function relativeTime(timestamp: number, locale: string): string {
  const diff = timestamp - Date.now()
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const minutes = Math.round(diff / 60_000)
  if (Math.abs(minutes) < 60) return format.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return format.format(hours, 'hour')
  return format.format(Math.round(hours / 24), 'day')
}

/** Grid span of a quick action card: 2 of 6 tracks (lg) normally; the short last row fills the width. */
function quickActionSpan(index: number, count: number): string {
  const lastRow = count % 3
  const inLastRow = lastRow !== 0 && index >= count - lastRow
  const lg = !inLastRow ? 'lg:col-span-2' : lastRow === 2 ? 'lg:col-span-3' : 'lg:col-span-6'
  const sm = count % 2 === 1 && index === count - 1 ? 'sm:col-span-2' : ''
  return `${sm} ${lg}`.trim()
}
