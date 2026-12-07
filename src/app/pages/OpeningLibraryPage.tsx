import { ArrowRight, GitBranch, GraduationCap, ListTree, Shuffle, Swords, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BoardPreview } from '@/components/openings/BoardPreview'
import { DifficultyDots } from '@/components/openings/DifficultyDots'
import { LinePlayback } from '@/components/openings/LinePlayback'
import { trainingPath } from '@/components/openings/labels'
import { useI18n } from '@/i18n'
import { contentText } from '@/i18n/content'
import { keyToFen } from '@/openings/position-key'
import { getAllRepertoires } from '@/openings/repertoire.registry'
import type { RepertoireService } from '@/openings/repertoire.service'
import { defaultTeachingLine } from '@/training/training.config'

/** /openings: every curated opening with its real coverage numbers. */
export function OpeningLibraryPage() {
  const { m } = useI18n()
  const repertoires = getAllRepertoires()
  return (
    <div className="stagger mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <header className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,#16a34a_14%,transparent)]" aria-hidden="true">
          <img src="/icons/nav/openings.svg" alt="" className="size-8" />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{m.library.title}</h1>
          <p className="mt-1 text-sm text-fg-muted">{m.library.subtitle}</p>
        </div>
      </header>
      <ul className="mt-6 grid gap-5 2xl:grid-cols-2">
        {repertoires.map((repertoire) => (
          <OpeningCard key={repertoire.opening.id} repertoire={repertoire} />
        ))}
      </ul>
    </div>
  )
}

function OpeningCard({ repertoire }: { repertoire: RepertoireService }) {
  const { m, locale } = useI18n()
  const [playing, setPlaying] = useState(false)
  const { opening } = repertoire
  const metrics = repertoire.coverage()
  const content = contentText(locale, opening.id)
  const name = content.openingName(opening.name)
  const line = defaultTeachingLine(repertoire, { kind: 'all' }, opening.trainingSide)
  const rootFen = keyToFen(repertoire.graph.rootKey)

  return (
    <li className="lift group/card grid overflow-hidden rounded-2xl border border-line bg-panel shadow-sm hover:border-accent/40 md:grid-cols-[260px_minmax(0,1fr)]">
      <Link
        to={`/openings/${opening.id}`}
        aria-label={name}
        onMouseEnter={() => setPlaying(true)}
        onMouseLeave={() => setPlaying(false)}
        onFocus={() => setPlaying(true)}
        onBlur={() => setPlaying(false)}
        className="relative block bg-[color-mix(in_srgb,var(--color-accent)_7%,var(--color-app))] p-5"
      >
        <div className="mx-auto w-full max-w-60 transition-transform duration-300 group-hover/card:scale-[1.02]">
          {playing && line !== null && line.plies.length > 0 ? (
            <LinePlayback
              id={`play-${opening.id}`}
              startFen={keyToFen(line.plies[0]?.fromKey ?? line.startKey)}
              plies={line.plies}
              orientation={opening.trainingSide}
              label={m.library.previewLabel(name, opening.rootMoves)}
              stepMs={800}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <div className="overflow-hidden rounded-md shadow-lg ring-1 ring-line">
                <BoardPreview id={`preview-${opening.id}`} fen={rootFen} label={m.library.previewLabel(name, opening.rootMoves)} />
              </div>
              <p className="text-center text-xs leading-snug text-fg-subtle">{m.library.hoverHint}</p>
            </div>
          )}
        </div>
      </Link>

      <div className="flex min-w-0 flex-col p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={`/openings/${opening.id}`} className="text-xl font-extrabold transition-colors hover:text-accent">
              {name}
            </Link>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
              <span dir="ltr" className="rounded-full bg-elevated px-2 py-0.5 font-semibold">
                {opening.rootMoves}
              </span>
              <span className="rounded-full bg-elevated px-2 py-0.5 text-fg-muted">
                ECO {opening.eco[0]}–{opening.eco[opening.eco.length - 1]}
              </span>
              <span className="rounded-full bg-elevated px-2 py-0.5 text-fg-muted">{m.library.repertoireOf(opening.trainingSide)}</span>
            </div>
          </div>
          <DifficultyDots difficulty={opening.difficulty} />
        </div>

        <p className="mt-3 text-sm leading-relaxed text-fg-muted">{content.openingDescription(opening.description)}</p>

        <dl className="mt-4 grid grid-cols-3 gap-2">
          <Stat icon={GitBranch} tint="#60a5fa" label={m.library.variations} value={metrics.variations} />
          <Stat icon={ListTree} tint="#a78bfa" label={m.library.lines} value={metrics.lines} />
          <Stat icon={Swords} tint="#f87171" label={m.library.traps} value={metrics.trapLines} />
        </dl>

        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-fg-subtle">{m.library.families}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {opening.categories.map((category) => (
            <li key={category.id} className="flex items-center gap-1.5 rounded-full border border-line bg-app/50 px-2.5 py-1 text-xs font-medium">
              <span aria-hidden="true">{category.emoji}</span>
              {content.categoryName(category)}
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
          <Link to={`/openings/${opening.id}`} className="play-start inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-bold text-on-accent hover:bg-accent-hover">
            {m.library.explore}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
          <Link to={trainingPath('learn', opening.id, 'all')} aria-label={m.training.library.learnVariation(name)} className={ACTION}>
            <GraduationCap className="size-4 text-sky-400" aria-hidden="true" /> {m.training.library.learn}
          </Link>
          <Link to={trainingPath('practice', opening.id, 'all')} aria-label={m.training.library.practiceVariation(name)} className={ACTION}>
            <Target className="size-4 text-rose-400" aria-hidden="true" /> {m.training.library.practice}
          </Link>
          <Link to={trainingPath('practice', opening.id, 'all', { strategy: 'random', length: 'all' })} className={ACTION}>
            <Shuffle className="size-4 text-amber-400" aria-hidden="true" /> {m.training.library.mixed}
          </Link>
        </div>
      </div>
    </li>
  )
}

function Stat({ icon: Icon, tint, label, value }: { icon: LucideIcon; tint: string; label: string; value: number }) {
  return (
    <div style={{ '--tint': tint } as React.CSSProperties} className="flex items-center gap-2.5 rounded-lg bg-elevated/70 px-3 py-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-[color-mix(in_srgb,var(--tint)_16%,transparent)] text-[var(--tint)]">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      {/* dt before dd (valid HTML), shown value-first. */}
      <div className="flex min-w-0 flex-col-reverse">
        <dt className="mt-0.5 truncate text-xs text-fg-subtle">{label}</dt>
        <dd className="text-lg font-extrabold leading-none tabular-nums">{value}</dd>
      </div>
    </div>
  )
}

const ACTION =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-line bg-elevated px-3.5 text-sm font-semibold text-fg-muted transition duration-200 hover:-translate-y-px hover:border-accent/40 hover:text-fg active:translate-y-0'
