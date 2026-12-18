import { BookOpen, ChartColumn, ChessKing, ChevronRight, Cpu, ExternalLink, GitBranch, GraduationCap, LibraryBig, Lightbulb, ListTree, Play, Shuffle, Swords, Target, TriangleAlert } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { BoardPreview } from '@/components/openings/BoardPreview'
import { Breadcrumbs } from '@/components/openings/Breadcrumbs'
import { CATEGORY_ICONS } from '@/components/openings/icons'
import { explorerPath, trainingPath } from '@/components/openings/labels'
import { topLevelFor } from '@/components/openings/opening-view.utils'
import { VariationGrid } from '@/components/openings/VariationCard'
import { Collapsible } from '@/components/ui/Collapsible'
import { useI18n } from '@/i18n'
import type { Messages } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { ContentText } from '@/i18n/content'
import { getEngineChecks } from '@/openings/engine-checks'
import type { OpeningCategory } from '@/openings/opening.types'
import { keyToFen } from '@/openings/position-key'
import { getRepertoire } from '@/openings/repertoire.registry'
import { OpeningFlag } from '@/components/openings/OpeningFlag'
import { ProgressBar, ResumeLink, StageIcons } from '@/components/openings/OpeningProgress'
import { useStageProgress } from '@/components/openings/opening-progress'
import { useResumePoint } from '@/stores/resume.store'
import { STAGES } from '@/training/stages'
import { ScopeProgress } from '@/components/progress/ScopeProgress'
import type { RepertoireService } from '@/openings/repertoire.service'
import { useViewedOpening } from '@/hooks/useViewedOpening'

/** /openings/:openingId: hero, category tabs and variation cards, traps, stats and sources. */
export function OpeningDetailPage() {
  const { openingId = '' } = useParams()
  const repertoire = getRepertoire(openingId)
  if (repertoire === null) return <Navigate to="/openings" replace />
  return <OpeningDetail repertoire={repertoire} />
}

function OpeningDetail({ repertoire }: { repertoire: RepertoireService }) {
  const { m } = useI18n()
  useViewedOpening(repertoire.opening.id)
  const content = useContent(repertoire.opening.id)
  const { opening } = repertoire
  const name = content.openingName(opening.name)
  const metrics = repertoire.coverage()
  const checks = getEngineChecks(opening.id)
  const traps = repertoire.getTrapLines()
  const [params, setParams] = useSearchParams()
  const filter = categoryFilterOf(repertoire, params.get('category'))
  const shown = topLevelFor(repertoire, filter)
  const setFilter = (next: string): void => {
    const updated = new URLSearchParams(params)
    if (next === 'all') updated.delete('category')
    else updated.set('category', next)
    setParams(updated, { replace: true })
  }
  const activeCategory = opening.categories.find((category) => category.id === filter)

  return (
    <div className="mx-auto max-w-6xl animate-fade-up space-y-5 p-3 sm:p-6 lg:p-8">
      <Breadcrumbs items={[{ label: m.detail.openings, to: '/openings' }, { label: name }]} />

      {/* Hero: board, name, starting moves, numbers, actions. Long texts live in "About" below. */}
      <header className="hero-surface grid gap-5 overflow-hidden rounded-2xl border border-line p-4 shadow-sm sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:p-5">
        <Link to={explorerPath(opening.id)} aria-label={`${m.detail.explore}: ${name}`} className="group/hero mx-auto block w-full max-w-72 sm:max-w-none">
          <div className="overflow-hidden rounded-lg shadow-xl ring-1 ring-line transition-transform duration-300 group-hover/hero:scale-[1.015]">
            <BoardPreview id={`detail-${opening.id}`} fen={keyToFen(repertoire.graph.rootKey)} label={m.detail.startPosition(name)} orientation={opening.trainingSide} showNotation />
          </div>
        </Link>
        <div className="flex min-w-0 flex-col justify-center gap-4">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2.5 text-2xl font-extrabold leading-tight sm:gap-3 sm:text-3xl">
              {opening.flag !== undefined && <OpeningFlag code={opening.flag} className="h-5 sm:h-6" />}
              <span className="min-w-0">{name}</span>
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-fg-muted">
                <bdi dir="ltr">{opening.rootMoves}</bdi>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-fg/8 px-2.5 py-0.5 text-xs font-semibold text-fg"><SmoothIcon icon={ChessKing} className="size-3.5" /> {m.detail.trainingSide(opening.trainingSide)}</span>
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <HeroStat icon={GitBranch} tint="#60a5fa" value={metrics.variations} label={m.detail.statVariations(metrics.variations)} />
            <HeroStat icon={ListTree} tint="#a78bfa" value={metrics.lines} label={m.detail.statLines(metrics.lines)} />
            <HeroStat icon={Swords} tint="#f87171" value={metrics.trapLines} label={m.detail.statTraps(metrics.trapLines)} />
            <HeroStat icon={Cpu} tint="#34d399" value={checks?.checks.length ?? 0} label={m.detail.statChecks(checks?.checks.length ?? 0)} />
          </dl>
          <OverallProgress repertoire={repertoire} name={name} />
          <ScopeProgress repertoire={repertoire} scope={{ kind: 'all' }} name={name} variant="full" className="max-w-md" />
          <div className="flex flex-wrap gap-2">
            <Link data-magnetic to={explorerPath(opening.id)} className="play-start inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-bold text-on-accent transition-colors hover:bg-accent-hover">
              <SmoothIcon icon={Play} filled className="size-4" /> {m.detail.explore}
            </Link>
            <Link to={trainingPath('learn', opening.id, 'all')} className={HERO_ACTION}>
              <SmoothIcon icon={GraduationCap} className="size-4 text-sky-500" /> {m.training.library.learn}
            </Link>
            <Link to={trainingPath('practice', opening.id, 'all', { strategy: 'random', length: 'all' })} className={HERO_ACTION}>
              <SmoothIcon icon={Shuffle} className="size-4 text-amber-500" /> {m.training.library.mixed}
            </Link>
          </div>
        </div>
      </header>

      <Collapsible icon={BookOpen} title={m.detail.about} hint={`${m.detail.goals} · ${m.detail.keyIdeas}`}>
        <p className="text-sm leading-relaxed text-fg-muted">{content.openingDescription(opening.description)}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <IdeaList icon={Target} title={m.detail.goals} items={opening.objectives.map((text, index) => content.objective(index, text))} />
          <IdeaList icon={Lightbulb} title={m.detail.keyIdeas} items={opening.strategicIdeas.map((text, index) => content.idea(index, text))} />
        </div>
      </Collapsible>

      <section aria-labelledby="variations-heading" className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="variations-heading" className="text-xl font-bold">
            {m.detail.variations}
          </h2>
          {activeCategory !== undefined && (
            <Link
              to={trainingPath('practice', opening.id, `category:${activeCategory.id}`)}
              aria-label={m.training.library.practiceGroup(content.categoryName(activeCategory))}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 text-xs font-semibold text-fg-muted transition-colors hover:border-fg-subtle/40 hover:text-fg"
            >
              <SmoothIcon icon={Target} className="size-3.5 text-rose-500" /> {m.detail.practiceCategory(tabLabel(m, content, activeCategory))}
            </Link>
          )}
        </div>
        {/* Compact category tabs; they scroll sideways on narrow screens instead of wrapping. */}
        <div role="group" aria-label={m.detail.filter} className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <FilterTab label={m.detail.all} count={repertoire.getVariations().length} active={filter === 'all'} onClick={() => setFilter('all')} />
          {opening.categories.map((category) => {
            const count = repertoire.getVariationsByCategory(category.id).length
            if (count === 0) return null
            return <FilterTab key={category.id} label={tabLabel(m, content, category)} icon={CATEGORY_ICONS[category.icon]} count={count} active={filter === category.id} onClick={() => setFilter(category.id)} />
          })}
        </div>
        <VariationGrid key={filter} repertoire={repertoire} variations={shown} />
      </section>

      {traps.length > 0 && (
        <section aria-labelledby="traps-heading" className="pt-2">
          <h2 id="traps-heading" className="flex items-center gap-2 text-xl font-bold">
            <SmoothIcon icon={TriangleAlert} className="size-5 text-fg-muted" /> {m.detail.traps}
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {traps.map((line) => (
              <li key={line.id}>
                <Link
                  to={explorerPath(opening.id, line.variationId, line.id)}
                  className="group flex h-full items-center justify-between gap-2 rounded-lg border border-line bg-panel px-3 py-2.5 text-sm transition-all hover:border-danger/50"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{content.lineName(line)}</span>
                    <span className="block truncate text-xs text-fg-subtle">{variationNameOf(repertoire, content, line.variationId)}</span>
                  </span>
                  <SmoothIcon icon={ChevronRight} className="size-4 shrink-0 text-fg-subtle group-hover:text-fg rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-3 pb-4">
        <Collapsible icon={ChartColumn} title={m.detail.allStats}>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            <Metric label={m.detail.metricPositions} value={metrics.positions} />
            <Metric label={m.detail.metricMoves} value={metrics.edges} />
            <Metric label={m.detail.metricReplies} value={metrics.opponentReplies} />
            <Metric label={m.detail.metricAnnotations} value={metrics.annotations} />
            <Metric label={m.detail.metricEndpoints} value={metrics.endpoints} />
            <Metric label={m.detail.metricTranspositions} value={metrics.transpositions} />
            <Metric label={m.detail.metricLongest} value={metrics.longestPrincipalMoves} />
            <div className="rounded-md bg-elevated px-3 py-2">
              <dt className="text-xs text-fg-subtle">ECO</dt>
              <dd className="text-lg font-bold tabular-nums" dir="ltr">
                {opening.eco[0]}–{opening.eco[opening.eco.length - 1]}
              </dd>
            </div>
          </dl>
        </Collapsible>

        <Collapsible icon={LibraryBig} title={m.detail.sources}>
          <ul className="space-y-2 text-sm">
            {opening.sources.map((source) => (
              <li key={source.id} className="text-fg-muted">
                <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-fg hover:text-fg">
                  {source.title} <SmoothIcon icon={ExternalLink} className="size-3.5" />
                </a>
                {source.license !== undefined && <span className="text-fg-subtle"> · {source.license}</span>}
                <span className="block text-xs">{content.sourceUsage(source)}</span>
              </li>
            ))}
          </ul>
          {checks !== null && (
            <p className="mt-4 text-xs text-fg-subtle">
              {m.detail.engineNote(
                `${checks.engine.name ?? 'Stockfish'} (${checks.engine.build}`,
                `${checks.engine.nnue.length > 0 ? m.detail.network(checks.engine.nnue.join(', ')) : ''})`,
                checks.checkDepth,
                checks.generatedAt.slice(0, 10),
              )}
            </p>
          )}
        </Collapsible>
      </div>
    </div>
  )
}

function HeroStat({ icon: Icon, tint, value, label }: { icon: LucideIcon; tint: string; value: number; label: string }) {
  return (
    <div style={{ '--tint': tint } as CSSProperties} className="flex min-w-0 flex-col-reverse rounded-lg bg-elevated/70 px-3 py-2">
      <dt className="mt-1 truncate text-xs leading-none text-fg-subtle">{label}</dt>
      <dd className="flex items-center gap-1.5 text-xl font-extrabold leading-none tabular-nums">
        <SmoothIcon icon={Icon} className="size-4 shrink-0 text-[var(--tint)]" />
        {value}
      </dd>
    </div>
  )
}

function IdeaList({ icon: Icon, title, items }: { icon: LucideIcon; title: string; items: readonly string[] }) {
  return (
    <div className="rounded-lg bg-elevated/50 p-3.5">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
        <SmoothIcon icon={Icon} className="size-4 text-fg-muted" /> {title}
      </h3>
      <ul className="space-y-1.5 text-sm text-fg-muted">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-fg-muted" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-elevated px-3 py-2">
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="text-lg font-bold tabular-nums">{value}</dd>
    </div>
  )
}

function variationNameOf(repertoire: RepertoireService, content: ContentText, variationId: string): string | undefined {
  const variation = repertoire.getVariation(variationId)
  return variation === null ? undefined : content.variationName(variation)
}

const HERO_ACTION =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line bg-elevated px-4 text-sm font-semibold text-fg transition duration-200 hover:-translate-y-px hover:border-fg-subtle/40 active:translate-y-0'

function FilterTab({ label, icon: Icon, count, active, onClick }: { label: string; icon?: LucideIcon; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
        active ? 'border-secondary bg-secondary text-on-secondary' : 'border-line bg-panel text-fg-muted hover:border-fg-subtle/40 hover:text-fg'
      }`}
    >
      {Icon !== undefined && <SmoothIcon icon={Icon} className="size-4" />}
      {label}
      <span className={`tabular-nums ${active ? 'opacity-80' : 'text-fg-subtle'}`}>{count}</span>
    </button>
  )
}

function tabLabel(m: Messages, content: ContentText, category: OpeningCategory): string {
  return m.detail.categoryTabs[category.id] ?? content.categoryName(category)
}

/** 'all' or a category id of this opening (unknown values fall back to 'all'). */
function categoryFilterOf(repertoire: RepertoireService, value: string | null): string {
  return value !== null && repertoire.opening.categories.some((category) => category.id === value) ? value : 'all'
}

/**
 * The opening's own progress, from every line once (Learn / Train / Practice), and Resume when the
 * trainee has studied it before: the exact line, stage and move.
 */
function OverallProgress({ repertoire, name }: { repertoire: RepertoireService; name: string }) {
  const { m } = useI18n()
  const p = m.openingProgress
  const content = useContent(repertoire.opening.id)
  const value = useStageProgress(repertoire, { kind: 'all' })
  const point = useResumePoint(repertoire.opening.id)
  const resumeLine = point?.lineId == null ? null : repertoire.getLine(point.lineId)
  const resumeVariation = point === null ? null : repertoire.getVariation(point.variationId)
  return (
    <section aria-label={p.overall} className="flex max-w-md flex-col gap-2 rounded-xl bg-fg/[0.035] p-3" data-testid="opening-progress" data-progress={value.mastered ? 'mastered' : value.state}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold text-fg-subtle">{p.overall}</h2>
        <StageIcons value={value} size="md" />
      </div>
      {value.state === 'untouched' ? (
        <p className="text-sm text-fg-muted">{p.notStarted}</p>
      ) : (
        <ProgressBar value={value} label={p.percentDone(name, Math.round(value.ratio * 100))} tone={value.mastered ? 'gold' : value.state === 'done' ? 'success' : 'neutral'} />
      )}
      <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-fg-subtle tabular-nums">
        {STAGES.map((stage) => (
          <span key={stage}>{p.stage(m.stages.names[stage], value[stage].done, value[stage].total)}</span>
        ))}
      </p>
      {point !== null && resumeVariation !== null && (
        <div className="flex items-center justify-between gap-3 border-t border-line pt-2" data-testid="opening-resume">
          <p className="min-w-0 text-xs">
            <span className="block font-semibold text-sky-300">{p.lastActive}</span>
            <span className="block truncate text-fg-muted" title={content.variationName(resumeVariation)}>
              {p.resumeWhere(m.stages.names[point.stage], resumeLine !== null ? content.lineName(resumeLine) : content.variationName(resumeVariation))}
            </span>
          </p>
          <ResumeLink repertoire={repertoire} point={point} className="h-8 shrink-0" />
        </div>
      )}
    </section>
  )
}
