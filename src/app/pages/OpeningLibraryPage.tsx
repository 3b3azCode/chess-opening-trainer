import { ArrowRight, GitBranch, GraduationCap, ListTree, Shuffle, Swords, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BoardPreview } from '@/components/openings/BoardPreview'
import { LinePlayback } from '@/components/openings/LinePlayback'
import { trainingPath } from '@/components/openings/labels'
import { useI18n } from '@/i18n'
import { contentText } from '@/i18n/content'
import { keyToFen } from '@/openings/position-key'
import { getAllRepertoires } from '@/openings/repertoire.registry'
import type { RepertoireService } from '@/openings/repertoire.service'
import { OpeningFlag } from '@/components/openings/OpeningFlag'
import { ScopeProgress } from '@/components/progress/ScopeProgress'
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
      {/* Responsive grid: as many ~17rem cards per row as fit, so new openings just add cards.
          A lone opening gets one wide row instead (the card turns horizontal by container query). */}
      <ul
        className={`mt-6 grid gap-4 ${
          repertoires.length === 1 ? 'max-w-5xl grid-cols-1' : '[grid-template-columns:repeat(auto-fill,minmax(min(100%,17rem),1fr))]'
        }`}
      >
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
  const label = m.library.previewLabel(name, opening.rootMoves)

  return (
    <li data-testid="opening-card" className="lift group/card @container min-w-0 overflow-hidden rounded-2xl border border-line bg-panel shadow-sm hover:border-accent/40">
      <div className="flex h-full min-w-0 flex-col @[40rem]:grid @[40rem]:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] @[52rem]:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      {/* Board preview on top. The board, its coordinates and the move playback are LTR in every language. */}
      <Link
        to={`/openings/${opening.id}`}
        aria-label={name}
        title={m.library.hoverHint}
        onMouseEnter={() => setPlaying(true)}
        onMouseLeave={() => setPlaying(false)}
        onFocus={() => setPlaying(true)}
        onBlur={() => setPlaying(false)}
        className="block bg-[color-mix(in_srgb,var(--color-accent)_7%,var(--color-app))] p-3 @[40rem]:p-5"
      >
        <div className="overflow-hidden rounded-md shadow-lg ring-1 ring-line">
          {playing && line !== null && line.plies.length > 0 ? (
            <LinePlayback
              id={`play-${opening.id}`}
              startFen={keyToFen(line.plies[0]?.fromKey ?? line.startKey)}
              plies={line.plies}
              orientation={opening.trainingSide}
              label={label}
              stepMs={800}
              showNotation
              hideCaption
            />
          ) : (
            <BoardPreview id={`preview-${opening.id}`} fen={rootFen} label={label} orientation={opening.trainingSide} showNotation />
          )}
        </div>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3.5 @[40rem]:gap-4 @[40rem]:p-6">
        <div className="min-w-0">
          <h2 className="flex min-w-0 items-center gap-2 text-base font-extrabold leading-tight @[40rem]:gap-2.5 @[40rem]:text-2xl">
            {opening.flag !== undefined && <OpeningFlag code={opening.flag} className="h-3.5 @[40rem]:h-5" />}
            <Link to={`/openings/${opening.id}`} className="truncate transition-colors hover:text-accent">
              {name}
            </Link>
          </h2>
          {/* Aligned with the name; the notation itself always reads left-to-right. */}
          <p className="mt-0.5 truncate text-xs font-semibold text-fg-subtle @[40rem]:mt-1.5 @[40rem]:text-sm">
            <bdi dir="ltr">{opening.rootMoves}</bdi>
          </p>
        </div>

        <p className="line-clamp-2 text-xs leading-relaxed text-fg-muted @[40rem]:line-clamp-none @[40rem]:text-sm">{content.openingDescription(opening.description)}</p>

        <dl className="grid grid-cols-3 gap-1.5">
          <Stat icon={GitBranch} tint="#60a5fa" label={m.library.variations} value={metrics.variations} />
          <Stat icon={ListTree} tint="#a78bfa" label={m.library.lines} value={metrics.lines} />
          <Stat icon={Swords} tint="#f87171" label={m.library.traps} value={metrics.trapLines} />
        </dl>

        {/* Shown only once something was practised, so a fresh library stays uncluttered. */}
        <ScopeProgress repertoire={repertoire} scope={ALL} name={name} />

        <div className="mt-auto grid grid-cols-2 gap-1.5 pt-1 @[40rem]:gap-2 @[52rem]:grid-cols-4">
          <Link to={`/openings/${opening.id}`} className="play-start inline-flex h-9 @[40rem]:h-10 items-center justify-center gap-1.5 rounded-lg bg-accent px-2 text-xs font-bold text-on-accent hover:bg-accent-hover">
            {m.library.explore}
            <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          </Link>
          <Link to={trainingPath('learn', opening.id, 'all')} aria-label={m.training.library.learnVariation(name)} className={ACTION}>
            <GraduationCap className="size-3.5 shrink-0 text-sky-400" aria-hidden="true" />
            <span className="truncate">{m.training.library.learn}</span>
          </Link>
          <Link to={trainingPath('practice', opening.id, 'all')} aria-label={m.training.library.practiceVariation(name)} className={ACTION}>
            <Target className="size-3.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span className="truncate">{m.training.library.practice}</span>
          </Link>
          <Link to={trainingPath('practice', opening.id, 'all', { strategy: 'random', length: 'all' })} className={ACTION}>
            <Shuffle className="size-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="truncate">{m.training.library.mixed}</span>
          </Link>
        </div>
      </div>
      </div>
    </li>
  )
}

function Stat({ icon: Icon, tint, label, value }: { icon: LucideIcon; tint: string; label: string; value: number }) {
  return (
    // dt before dd (valid HTML), shown value-first: icon + number on top, label below.
    <div style={{ '--tint': tint } as React.CSSProperties} className="flex min-w-0 flex-col-reverse rounded-md bg-elevated/70 px-2 py-1.5 @[40rem]:rounded-lg @[40rem]:px-3 @[40rem]:py-2.5">
      <dt className="mt-1 truncate text-[11px] leading-none text-fg-subtle @[40rem]:mt-1.5 @[40rem]:text-xs">{label}</dt>
      <dd className="flex items-center gap-1.5 text-sm font-extrabold leading-none tabular-nums @[40rem]:text-xl">
        <Icon className="size-3.5 shrink-0 text-[var(--tint)] @[40rem]:size-4" aria-hidden="true" />
        {value}
      </dd>
    </div>
  )
}

const ALL = { kind: 'all' } as const

const ACTION =
  'inline-flex h-9 @[40rem]:h-10 min-w-0 items-center justify-center gap-1 rounded-lg border border-line bg-elevated px-1.5 text-xs font-semibold text-fg-muted transition duration-200 hover:-translate-y-px hover:border-accent/40 hover:text-fg active:translate-y-0'
