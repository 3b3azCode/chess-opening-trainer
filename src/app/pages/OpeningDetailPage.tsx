import { ChevronRight, Cpu, ExternalLink, GitBranch, GraduationCap, ListTree, Play, Shuffle, Swords, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { BoardPreview } from '@/components/openings/BoardPreview'
import { Breadcrumbs } from '@/components/openings/Breadcrumbs'
import { explorerPath, trainingPath } from '@/components/openings/labels'
import { variationCardId } from '@/components/openings/opening-view.utils'
import { TONE_COLOR } from '@/components/openings/tones'
import { VariationCard } from '@/components/openings/VariationCard'
import { VariationMap } from '@/components/openings/VariationMap'
import { Collapsible } from '@/components/ui/Collapsible'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { ContentText } from '@/i18n/content'
import { getEngineChecks } from '@/openings/engine-checks'
import { keyToFen } from '@/openings/position-key'
import { getRepertoire } from '@/openings/repertoire.registry'
import type { RepertoireService } from '@/openings/repertoire.service'

/** /openings/:openingId: hero, variation map, variation cards by category, traps, stats and sources. */
export function OpeningDetailPage() {
  const { openingId = '' } = useParams()
  const repertoire = getRepertoire(openingId)
  if (repertoire === null) return <Navigate to="/openings" replace />
  return <OpeningDetail repertoire={repertoire} />
}

function OpeningDetail({ repertoire }: { repertoire: RepertoireService }) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const { opening } = repertoire
  const name = content.openingName(opening.name)
  const metrics = repertoire.coverage()
  const checks = getEngineChecks(opening.id)
  const traps = repertoire.getTrapLines()
  const { id: flashId, trigger: flashCard } = useFlash()

  const pick = useCallback(
    (variationId: string) => {
      const card = document.getElementById(variationCardId(variationId))
      if (card === null) return
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      card.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' })
      card.querySelector<HTMLElement>('a')?.focus({ preventScroll: true })
      flashCard(variationId)
    },
    [flashCard],
  )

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
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{name}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-fg-muted">
                <bdi dir="ltr">{opening.rootMoves}</bdi>
              </span>
              <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">{m.detail.trainingSide(opening.trainingSide)}</span>
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <HeroStat icon={GitBranch} tint="#60a5fa" value={metrics.variations} label={m.detail.statVariations(metrics.variations)} />
            <HeroStat icon={ListTree} tint="#a78bfa" value={metrics.lines} label={m.detail.statLines(metrics.lines)} />
            <HeroStat icon={Swords} tint="#f87171" value={metrics.trapLines} label={m.detail.statTraps(metrics.trapLines)} />
            <HeroStat icon={Cpu} tint="#34d399" value={checks?.checks.length ?? 0} label={m.detail.statChecks(checks?.checks.length ?? 0)} />
          </dl>
          <div className="flex flex-wrap gap-2">
            <Link to={explorerPath(opening.id)} className="play-start inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-bold text-on-accent transition-colors hover:bg-accent-hover">
              <Play className="size-4 fill-current rtl:-scale-x-100" aria-hidden="true" /> {m.detail.explore}
            </Link>
            <Link to={trainingPath('learn', opening.id, 'all')} className={HERO_ACTION}>
              <GraduationCap className="size-4 text-sky-500" aria-hidden="true" /> {m.training.library.learn}
            </Link>
            <Link to={trainingPath('practice', opening.id, 'all', { strategy: 'random', length: 'all' })} className={HERO_ACTION}>
              <Shuffle className="size-4 text-amber-500" aria-hidden="true" /> {m.training.library.mixed}
            </Link>
          </div>
        </div>
      </header>

      <Collapsible icon="📖" title={m.detail.about} hint={`${m.detail.goals} · ${m.detail.keyIdeas}`}>
        <p className="text-sm leading-relaxed text-fg-muted">{content.openingDescription(opening.description)}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <IdeaList emoji="🎯" title={m.detail.goals} items={opening.objectives.map((text, index) => content.objective(index, text))} />
          <IdeaList emoji="💡" title={m.detail.keyIdeas} items={opening.strategicIdeas.map((text, index) => content.idea(index, text))} />
        </div>
      </Collapsible>

      <VariationMap repertoire={repertoire} onPick={pick} />

      <section aria-labelledby="variations-heading" className="space-y-6 pt-2">
        <h2 id="variations-heading" className="text-xl font-bold">
          <span aria-hidden="true">♟️</span> {m.detail.variations}
        </h2>
        {opening.categories.map((category) => {
          const variations = repertoire.getVariationsByCategory(category.id)
          if (variations.length === 0) return null
          const categoryName = content.categoryName(category)
          return (
            <div key={category.id} style={{ '--tone': TONE_COLOR[category.tone] } as CSSProperties}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--tone)_16%,transparent)] text-lg" aria-hidden="true">
                  {category.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold leading-tight">{categoryName}</h3>
                  <p className="line-clamp-1 text-xs text-fg-subtle" title={content.categoryDescription(category)}>
                    {content.categoryDescription(category)}
                  </p>
                </div>
                <Link
                  to={trainingPath('practice', opening.id, `category:${category.id}`)}
                  aria-label={m.training.library.practiceGroup(categoryName)}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 text-xs font-semibold text-fg-muted transition-colors hover:border-[color-mix(in_srgb,var(--tone)_45%,var(--color-line))] hover:text-fg"
                >
                  <Target className="size-3.5 text-[var(--tone)]" aria-hidden="true" /> {m.training.library.practice}
                </Link>
              </div>
              <ul className="mt-3 grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,13rem),1fr))]">
                {variations.map((variation) => (
                  <VariationCard key={variation.id} repertoire={repertoire} variation={variation} tone={category.tone} flash={flashId === variation.id} />
                ))}
              </ul>
            </div>
          )
        })}
      </section>

      {traps.length > 0 && (
        <section aria-labelledby="traps-heading" className="pt-2">
          <h2 id="traps-heading" className="text-xl font-bold">
            <span aria-hidden="true">🪤</span> {m.detail.traps}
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
                  <ChevronRight className="size-4 shrink-0 text-fg-subtle group-hover:text-fg rtl:rotate-180" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-3 pb-4">
        <Collapsible icon="📊" title={m.detail.allStats}>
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

        <Collapsible icon="📚" title={m.detail.sources}>
          <ul className="space-y-2 text-sm">
            {opening.sources.map((source) => (
              <li key={source.id} className="text-fg-muted">
                <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-fg hover:text-accent">
                  {source.title} <ExternalLink className="size-3.5" aria-hidden="true" />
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

/** Which card is ringed after a jump from the map; clears itself. */
function useFlash(): { id: string | null; trigger: (id: string) => void } {
  const [id, setId] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const trigger = useCallback((next: string) => {
    window.clearTimeout(timer.current)
    setId(null)
    // Next frame, so the animation restarts when the same card is picked twice.
    window.requestAnimationFrame(() => setId(next))
    timer.current = window.setTimeout(() => setId(null), 1700)
  }, [])
  return { id, trigger }
}

function HeroStat({ icon: Icon, tint, value, label }: { icon: LucideIcon; tint: string; value: number; label: string }) {
  return (
    <div style={{ '--tint': tint } as CSSProperties} className="flex min-w-0 flex-col-reverse rounded-lg bg-elevated/70 px-3 py-2">
      <dt className="mt-1 truncate text-xs leading-none text-fg-subtle">{label}</dt>
      <dd className="flex items-center gap-1.5 text-xl font-extrabold leading-none tabular-nums">
        <Icon className="size-4 shrink-0 text-[var(--tint)]" aria-hidden="true" />
        {value}
      </dd>
    </div>
  )
}

function IdeaList({ emoji, title, items }: { emoji: string; title: string; items: readonly string[] }) {
  return (
    <div className="rounded-lg bg-elevated/50 p-3.5">
      <h3 className="mb-2 text-sm font-bold">
        <span aria-hidden="true">{emoji}</span> {title}
      </h3>
      <ul className="space-y-1.5 text-sm text-fg-muted">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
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
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line bg-elevated px-4 text-sm font-semibold text-fg transition duration-200 hover:-translate-y-px hover:border-accent/40 active:translate-y-0'
