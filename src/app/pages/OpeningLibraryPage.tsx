import { ChevronRight, GraduationCap, Shuffle, Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BoardPreview } from '@/components/openings/BoardPreview'
import { trainingPath } from '@/components/openings/labels'
import { useI18n } from '@/i18n'
import { contentText } from '@/i18n/content'
import { keyToFen } from '@/openings/position-key'
import { getAllRepertoires } from '@/openings/repertoire.registry'

/** /openings: every curated opening with its real coverage numbers. */
export function OpeningLibraryPage() {
  const { m, locale } = useI18n()
  const repertoires = getAllRepertoires()
  return (
    <div className="mx-auto max-w-6xl animate-fade-up p-4 sm:p-6 lg:p-8">
      <header className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,#16a34a_14%,transparent)]" aria-hidden="true">
          <img src="/icons/nav/openings.svg" alt="" className="size-8" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{m.library.title}</h1>
          <p className="mt-1 text-sm text-fg-muted">{m.library.subtitle}</p>
        </div>
      </header>
      <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {repertoires.map((repertoire) => {
          const { opening } = repertoire
          const metrics = repertoire.coverage()
          const content = contentText(locale, opening.id)
          const name = content.openingName(opening.name)
          return (
            <li key={opening.id} className="flex flex-col">
              <Link
                to={`/openings/${opening.id}`}
                className="group flex flex-1 flex-col rounded-xl border border-line bg-panel p-4 shadow-sm transition-all duration-200 hover:border-accent/50 hover:shadow-lg"
              >
                <div className="mx-auto w-full max-w-64">
                  <BoardPreview
                    id={`preview-${opening.id}`}
                    fen={keyToFen(repertoire.graph.rootKey)}
                    label={m.library.previewLabel(name, opening.rootMoves)}
                  />
                </div>
                <div className="mt-4 flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold group-hover:text-accent">{name}</h2>
                    <p className="text-xs text-fg-subtle">
                      <span dir="ltr">{opening.rootMoves}</span> · ECO {opening.eco[0]}–{opening.eco[opening.eco.length - 1]} ·{' '}
                      {m.library.repertoireOf(opening.trainingSide)}
                    </p>
                  </div>
                  <ChevronRight className="mt-1 size-5 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-fg-muted">{content.openingDescription(opening.description)}</p>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <Stat label={m.library.variations} value={metrics.variations} />
                  <Stat label={m.library.lines} value={metrics.lines} />
                  <Stat label={m.library.traps} value={metrics.trapLines} />
                </dl>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-fg-subtle"><GraduationCap className="size-3.5" aria-hidden="true" /> {m.library.andUp(m.labels.difficulty[opening.difficulty])}</p>
              </Link>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Link to={trainingPath('learn', opening.id, 'all')} aria-label={m.training.library.learnVariation(name)} className={ACTION}>
                  <GraduationCap className="size-4" aria-hidden="true" /> {m.training.library.learn}
                </Link>
                <Link to={trainingPath('practice', opening.id, 'all')} aria-label={m.training.library.practiceVariation(name)} className={ACTION}>
                  <Target className="size-4" aria-hidden="true" /> {m.training.library.practice}
                </Link>
                <Link to={trainingPath('practice', opening.id, 'all', { strategy: 'random', length: 'all' })} className={ACTION}>
                  <Shuffle className="size-4" aria-hidden="true" /> {m.training.library.mixed}
                </Link>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-sm bg-elevated px-2 py-1.5">
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="text-base font-bold tabular-nums">{value}</dd>
    </div>
  )
}

const ACTION =
  'flex h-9 items-center justify-center gap-1.5 rounded-md bg-elevated px-2 text-xs font-semibold text-fg-muted transition-colors hover:bg-line hover:text-fg'
