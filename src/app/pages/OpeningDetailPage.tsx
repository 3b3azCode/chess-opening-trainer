import { ArrowLeft, ExternalLink, Play } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { DIFFICULTY_LABELS, explorerPath, LINE_KIND_LABELS } from '@/components/openings/labels'
import { getEngineChecks } from '@/openings/engine-checks'
import type { VariationRecord } from '@/openings/opening.types'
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
    <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <Link to="/openings" className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden="true" /> Opening Library
      </Link>
      <header className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-bold">{opening.name}</h1>
          <p className="mt-1 text-sm text-fg-subtle">
            {opening.rootMoves} · ECO {opening.eco.join(', ')} · {opening.trainingSide === 'w' ? 'White' : 'Black'}{' '}
            repertoire · data v{opening.dataVersion}
          </p>
          <p className="mt-3 text-sm text-fg-muted">{opening.description}</p>
        </div>
        <Link
          to={explorerPath(opening.id)}
          className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover"
        >
          <Play className="size-4" aria-hidden="true" /> Explore variations
        </Link>
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card title="Objectives">
          <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
            {opening.objectives.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </Card>
        <Card title="Strategic ideas">
          <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
            {opening.strategicIdeas.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </Card>
      </div>

      <section aria-labelledby="coverage-heading" className="mt-6">
        <h2 id="coverage-heading" className="text-lg font-bold">Coverage</h2>
        <p className="text-xs text-fg-subtle">Counted from the validated repertoire graph.</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          <Metric label="Variations" value={metrics.variations} />
          <Metric label="Lines" value={metrics.lines} />
          <Metric label="Positions" value={metrics.positions} />
          <Metric label="Moves" value={metrics.edges} />
          <Metric label="Opponent replies prepared" value={metrics.opponentReplies} />
          <Metric label="Annotated moves" value={metrics.annotations} />
          <Metric label="Training endpoints" value={metrics.endpoints} />
          <Metric label="Trap lines" value={metrics.trapLines} />
          <Metric label="Transpositions" value={metrics.transpositions} />
          <Metric label="Longest main line (moves)" value={metrics.longestPrincipalMoves} />
          <Metric label="Engine-checked claims" value={checks?.checks.length ?? 0} />
        </dl>
      </section>

      <section aria-labelledby="variations-heading" className="mt-8">
        <h2 id="variations-heading" className="text-lg font-bold">Variations</h2>
        <div className="mt-3 space-y-6">
          {opening.categories.map((category) => {
            const variations = repertoire.getVariationsByCategory(category.id)
            if (variations.length === 0) return null
            return (
              <div key={category.id}>
                <h3 className="font-bold">{category.name}</h3>
                <p className="text-sm text-fg-subtle">{category.description}</p>
                <ul className="mt-2 grid gap-2 md:grid-cols-2">
                  {variations.map((variation) => (
                    <VariationCard key={variation.id} repertoire={repertoire} variation={variation} />
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      {traps.length > 0 && (
        <section aria-labelledby="traps-heading" className="mt-8">
          <h2 id="traps-heading" className="text-lg font-bold">Traps and instructive mistakes</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {traps.map((line) => (
              <li key={line.id}>
                <Link
                  to={explorerPath(opening.id, line.variationId, line.id)}
                  className="block h-full rounded-md border border-line bg-panel px-3 py-2 text-sm hover:border-accent/60"
                >
                  <span className="font-semibold">{line.name}</span>
                  <span className="block text-xs text-fg-subtle">
                    {repertoire.getVariation(line.variationId)?.name} · {line.endpoint.title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="sources-heading" className="mt-8 pb-4">
        <h2 id="sources-heading" className="text-lg font-bold">Sources and verification</h2>
        <ul className="mt-3 space-y-2 text-sm">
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
      </section>
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-line bg-panel p-4">
      <h2 className="mb-2 font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-line bg-panel px-3 py-2">
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}

function VariationCard({ repertoire, variation }: { repertoire: RepertoireService; variation: VariationRecord }) {
  const lines = repertoire.getLines(variation.id)
  const kinds = [...new Set(lines.map((line) => LINE_KIND_LABELS[line.kind]))]
  const parent = variation.parentId === null ? null : repertoire.getVariation(variation.parentId)
  return (
    <li>
      <Link
        to={explorerPath(repertoire.opening.id, variation.id)}
        className="flex h-full flex-col rounded-md border border-line bg-panel px-3 py-2 hover:border-accent/60"
      >
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{variation.name}</span>
          {variation.eco !== undefined && <span className="text-xs text-fg-subtle">{variation.eco}</span>}
          <span className={`text-xs ${variation.track === 'aggressive' ? 'text-warning' : 'text-accent'}`}>
            {variation.track === 'aggressive' ? 'Aggressive option' : 'Main repertoire'}
          </span>
        </span>
        {parent !== null && <span className="text-xs text-fg-subtle">Part of {parent.name}</span>}
        <span className="mt-1 line-clamp-2 text-sm text-fg-muted">{variation.description}</span>
        <span className="mt-auto pt-2 text-xs text-fg-subtle">
          {DIFFICULTY_LABELS[variation.difficulty]} · {lines.length === 0 ? 'Overview of its sub-variations' : `${lines.length} line${lines.length === 1 ? '' : 's'}: ${kinds.join(', ')}`}
        </span>
      </Link>
    </li>
  )
}
