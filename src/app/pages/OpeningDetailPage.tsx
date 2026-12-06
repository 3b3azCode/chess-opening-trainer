import { ChevronDown, ChevronRight, ExternalLink, Play } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { BoardPreview } from '@/components/openings/BoardPreview'
import { Breadcrumbs } from '@/components/openings/Breadcrumbs'
import { DifficultyDots } from '@/components/openings/DifficultyDots'
import { explorerPath, LINE_KIND_EMOJI } from '@/components/openings/labels'
import { definingMoves } from '@/components/openings/opening-view.utils'
import { TONES } from '@/components/openings/tones'
import { getEngineChecks } from '@/openings/engine-checks'
import type { CategoryTone, VariationRecord } from '@/openings/opening.types'
import { keyToFen } from '@/openings/position-key'
import { getRepertoire } from '@/openings/repertoire.registry'
import type { RepertoireService } from '@/openings/repertoire.service'

/** /openings/:openingId: overview, variations by category, traps, coverage and sources. */
export function OpeningDetailPage() {
  const { openingId = '' } = useParams()
  const repertoire = getRepertoire(openingId)
  if (repertoire === null) return <Navigate to="/openings" replace />
  const { opening } = repertoire
  const metrics = repertoire.coverage()
  const checks = getEngineChecks(opening.id)
  const traps = repertoire.getTrapLines()

  return (
    <div className="mx-auto max-w-6xl animate-fade-up p-4 sm:p-6 lg:p-8">
      <Breadcrumbs items={[{ label: 'Openings', to: '/openings' }, { label: opening.name }]} />

      <header className="mt-4 flex flex-col gap-5 rounded-lg border border-line bg-panel p-5 sm:flex-row sm:items-center">
        <div className="mx-auto w-40 shrink-0 sm:mx-0">
          <BoardPreview id={`detail-${opening.id}`} fen={keyToFen(repertoire.graph.rootKey)} label={`${opening.name} start position`} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold sm:text-3xl">{opening.name}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-elevated px-2.5 py-1 font-mono font-semibold" dir="ltr">{opening.rootMoves}</span>
            <span className="rounded-full bg-elevated px-2.5 py-1 text-fg-muted">ECO {opening.eco[0]}–{opening.eco[opening.eco.length - 1]}</span>
            <span className="rounded-full bg-accent/15 px-2.5 py-1 font-semibold text-accent">♔ {opening.trainingSide === 'w' ? 'White' : 'Black'}</span>
          </div>
          <p className="mt-3 line-clamp-2 max-w-2xl text-sm text-fg-muted">{opening.description}</p>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            <QuickStat value={metrics.variations} label="variations" />
            <QuickStat value={metrics.lines} label="lines" />
            <QuickStat value={metrics.trapLines} label="traps" />
            <QuickStat value={checks?.checks.length ?? 0} label="engine checks" />
          </dl>
        </div>
        <Link
          to={explorerPath(opening.id)}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-bold text-white shadow-[0_4px_0_0_#5d8a35] transition-all hover:bg-accent-hover active:translate-y-0.5 active:shadow-none"
        >
          <Play className="size-4 fill-current" aria-hidden="true" /> Explore
        </Link>
      </header>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <IdeaList emoji="🎯" title="Goals" items={opening.objectives} />
        <IdeaList emoji="💡" title="Key ideas" items={opening.strategicIdeas} />
      </div>

      <section aria-labelledby="variations-heading" className="mt-8">
        <h2 id="variations-heading" className="text-xl font-bold"><span aria-hidden="true">🌳</span> Variations</h2>
        <div className="mt-4 space-y-7">
          {opening.categories.map((category) => {
            const variations = repertoire.getVariationsByCategory(category.id)
            if (variations.length === 0) return null
            const tone = TONES[category.tone]
            return (
              <div key={category.id}>
                <h3 className="flex items-center gap-2.5 text-base font-bold">
                  <span className={`grid size-8 place-items-center rounded-md text-lg ${tone.tile}`} aria-hidden="true">
                    {category.emoji}
                  </span>
                  {category.name}
                </h3>
                <p className="mt-1 text-sm text-fg-subtle">{category.description}</p>
                <ul className="mt-3 grid gap-3 md:grid-cols-2">
                  {variations.map((variation, index) => (
                    <VariationCard key={variation.id} repertoire={repertoire} variation={variation} tone={category.tone} index={index} />
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      {traps.length > 0 && (
        <section aria-labelledby="traps-heading" className="mt-8">
          <h2 id="traps-heading" className="text-xl font-bold"><span aria-hidden="true">🪤</span> Traps</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {traps.map((line) => (
              <li key={line.id}>
                <Link
                  to={explorerPath(opening.id, line.variationId, line.id)}
                  className="group flex h-full items-center justify-between gap-2 rounded-md border border-line bg-panel px-3 py-2.5 text-sm transition-all hover:-translate-y-0.5 hover:border-danger/50"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{line.name}</span>
                    <span className="block truncate text-xs text-fg-subtle">{repertoire.getVariation(line.variationId)?.name}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-fg-subtle group-hover:text-fg rtl:rotate-180" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="group mt-8 rounded-lg border border-line bg-panel">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-bold">
          <span><span aria-hidden="true">📊</span> All statistics</span>
          <ChevronDown className="size-4 text-fg-subtle transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <dl className="grid grid-cols-2 gap-2 px-4 pb-4 sm:grid-cols-3 lg:grid-cols-5">
          <Metric label="Positions" value={metrics.positions} />
          <Metric label="Moves" value={metrics.edges} />
          <Metric label="Opponent replies prepared" value={metrics.opponentReplies} />
          <Metric label="Annotated moves" value={metrics.annotations} />
          <Metric label="Training endpoints" value={metrics.endpoints} />
          <Metric label="Transpositions" value={metrics.transpositions} />
          <Metric label="Longest main line (moves)" value={metrics.longestPrincipalMoves} />
        </dl>
      </details>

      <details className="group mt-3 mb-4 rounded-lg border border-line bg-panel">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-bold">
          <span><span aria-hidden="true">📚</span> Sources and verification</span>
          <ChevronDown className="size-4 text-fg-subtle transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="px-4 pb-4">
          <ul className="space-y-2 text-sm">
            {opening.sources.map((source) => (
              <li key={source.id} className="text-fg-muted">
                <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-fg hover:text-accent">
                  {source.title} <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
                {source.license !== undefined && <span className="text-fg-subtle"> · {source.license}</span>}
                <span className="block text-xs">{source.usage}</span>
              </li>
            ))}
          </ul>
          {checks !== null && (
            <p className="mt-4 text-xs text-fg-subtle">
              Engine checks: {checks.engine.name ?? 'Stockfish'} ({checks.engine.build}
              {checks.engine.nnue.length > 0 ? `, network ${checks.engine.nnue.join(', ')}` : ''}), depth {checks.checkDepth},
              recorded {checks.generatedAt.slice(0, 10)}. Scores are from White&apos;s point of view.
            </p>
          )}
        </div>
      </details>
    </div>
  )
}

function QuickStat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
      <dt className="text-xs text-fg-subtle">{label}</dt>
    </div>
  )
}

function IdeaList({ emoji, title, items }: { emoji: string; title: string; items: readonly string[] }) {
  return (
    <section className="rounded-lg border border-line bg-panel p-4">
      <h2 className="mb-2 font-bold">
        <span aria-hidden="true">{emoji}</span> {title}
      </h2>
      <ul className="space-y-1.5 text-sm text-fg-muted">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </section>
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

function VariationCard({
  repertoire,
  variation,
  tone,
  index,
}: {
  repertoire: RepertoireService
  variation: VariationRecord
  tone: CategoryTone
  index: number
}) {
  const lines = repertoire.getLines(variation.id)
  const childCount = variation.childIds.length
  const parent = variation.parentId === null ? null : repertoire.getVariation(variation.parentId)
  const traps = lines.filter((line) => line.kind === 'trap').length
  const classes = TONES[tone]
  return (
    <li className="animate-fade-up" style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}>
      <Link
        to={explorerPath(repertoire.opening.id, variation.id)}
        aria-label={variation.name}
        className={`group flex h-full gap-3 rounded-lg border border-line border-s-4 ${classes.edge} bg-panel p-3 transition-all hover:-translate-y-0.5 hover:bg-elevated/60 hover:shadow-lg`}
      >
        <div className="w-20 shrink-0 sm:w-24">
          <BoardPreview id={`var-${variation.id}`} fen={keyToFen(variation.startKey)} label={`${variation.name} position`} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          {parent !== null && <span className="truncate text-xs text-fg-subtle">{parent.name} ›</span>}
          <span className="flex items-start justify-between gap-2">
            <span className="font-bold leading-snug group-hover:text-fg">{variation.name}</span>
            {variation.eco !== undefined && (
              <span className="shrink-0 rounded-sm bg-elevated px-1.5 py-0.5 font-mono text-xs text-fg-muted">{variation.eco}</span>
            )}
          </span>
          <span className="mt-1 truncate font-mono text-xs text-fg-muted" dir="ltr">{definingMoves(repertoire, variation.id)}</span>
          <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-2 text-xs">
            <span className={`rounded-full px-2 py-0.5 font-semibold ${variation.track === 'aggressive' ? 'bg-rose-500/15 text-rose-300' : 'bg-accent/15 text-accent'}`}>
              {variation.track === 'aggressive' ? '⚔️ Aggressive' : '✅ Main'}
            </span>
            <DifficultyDots difficulty={variation.difficulty} />
            {lines.length > 0 ? (
              <span className="text-fg-subtle">
                {lines.length} line{lines.length === 1 ? '' : 's'}
                {traps > 0 && <> · {LINE_KIND_EMOJI.trap} {traps}</>}
              </span>
            ) : (
              <span className="text-fg-subtle">{childCount} sub-variation{childCount === 1 ? '' : 's'}</span>
            )}
          </span>
        </div>
      </Link>
    </li>
  )
}
