import { Link } from 'react-router-dom'
import { OpeningFlag } from '@/components/openings/OpeningFlag'
import { trainingPath } from '@/components/openings/labels'
import type { OpeningMastery } from '@/features/progress/dashboard'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import { getRepertoire } from '@/openings/repertoire.registry'
import { MasteryBar, MasteryLegend } from './MasteryBar'
import { percent } from './chart.utils'

/** One opening: its mastery as a hero number, the level breakdown, then every variation. */
export function OpeningMasteryPanel({ mastery }: { mastery: OpeningMastery }) {
  const { m } = useI18n()
  const p = m.progress
  const content = useContent(mastery.openingId)
  const repertoire = getRepertoire(mastery.openingId)
  if (repertoire === null) return null
  const name = content.openingName(repertoire.opening.name)
  const { summary } = mastery

  return (
    <section aria-label={name} data-testid={`mastery-${mastery.openingId}`} className="flex min-w-0 flex-col gap-5 rounded-xl border border-line bg-panel p-5 shadow-sm">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-lg font-extrabold">
            {repertoire.opening.flag !== undefined && <OpeningFlag code={repertoire.opening.flag} className="h-4" />}
            <Link to={`/openings/${repertoire.opening.id}`} className="truncate hover:text-secondary">{name}</Link>
          </h3>
          <p className="mt-0.5 text-sm text-fg-muted">
            {p.practised(summary.seen, summary.total)}
            {mastery.linesCompleted > 0 && ` · ${p.linesCompleted(mastery.linesCompleted)}`}
            {mastery.linesLearned > 0 && ` · ${p.linesLearned(mastery.linesLearned)}`}
          </p>
        </div>
        <p className="text-end">
          <span className="block text-4xl font-extrabold tabular-nums leading-none" data-testid="opening-mastery-value">{percent(summary.mastery)}%</span>
          <span className="text-xs font-semibold text-fg-muted">{m.progress.masteryTitle}</span>
        </p>
      </header>
      <div className="flex flex-col gap-2">
        <MasteryBar summary={summary} label={p.masteryOf(name, percent(summary.mastery))} />
        <MasteryLegend summary={summary} />
      </div>
      <p className="text-xs leading-relaxed text-fg-subtle">{p.masteryHelp}</p>

      <div>
        <h4 className="mb-2 text-sm font-bold text-fg-muted">{p.variations}</h4>
        <ul className="flex flex-col divide-y divide-line" data-testid="variation-mastery">
          {mastery.variations.map(({ id, depth, summary: variation }) => {
            const record = repertoire.getVariation(id)
            if (record === null) return null
            const variationName = content.variationName(record)
            const value = percent(variation.mastery)
            return (
              <li key={id} className="flex items-center gap-3 py-2.5" style={{ paddingInlineStart: `${depth * 1.25}rem` }}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`truncate text-sm ${depth === 0 ? 'font-semibold' : 'text-fg-muted'}`}>{variationName}</span>
                    {variation.due > 0 && (
                      <span className="shrink-0 rounded-full bg-warning/15 px-1.5 py-px text-[10px] font-bold text-warning">{p.due(variation.due)}</span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <MasteryBar summary={variation} size="sm" label={p.masteryOf(variationName, value)} />
                    <span className="w-9 shrink-0 text-end text-xs font-semibold tabular-nums text-fg-muted">{value}%</span>
                  </div>
                </div>
                <Link
                  to={trainingPath('practice', mastery.openingId, `variation:${id}`, { mode: 'guided' })}
                  aria-label={p.practiceLabel(variationName)}
                  className="shrink-0 rounded-md border border-line px-2.5 py-1 text-xs max-lg:min-h-9 max-lg:content-center font-semibold text-fg-muted transition hover:border-secondary/50 hover:text-secondary"
                >
                  {p.practice}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
