/**
 * 04 Play against Stockfish: the five real strength levels as a ladder, and the Coach on a real
 * position: the Opera Game after 6.Bc4, with the recorded verdict, evaluation and best move.
 */
import { Coffee, Cpu, Flame, Sprout, Swords } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import { Chess } from 'chess.js'
import { useMemo } from 'react'
import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import { formatScore } from '@/engine/score'
import { useI18n } from '@/i18n'
import { PLAY_LEVELS } from '@/play/play.levels'
import type { PlayLevelId, PlayRating } from '@/play/play.levels'
import { badgeKindOf } from '@/review/badges'
import { buildFrames } from '../demo/demo-line'
import { DemoBoard } from '../demo/DemoBoard'
import { DemoEvalBar } from '../demo/DemoEvalBar'
import { OPERA_EVALS, OPERA_MOVES } from '../demo/opera-review'
import { useAutoCycle } from '../demo/useAutoCycle'
import { Reveal } from '../Reveal'
import { SectionIntro } from './SectionIntro'

const ICONS: Readonly<Record<PlayLevelId, LucideIcon>> = { beginner: Sprout, casual: Coffee, club: Swords, strong: Flame, maximum: Cpu }
/** The player's (White's) move the Coach rates: 6.Bc4, ply 11 of the recorded review. */
const COACH_PLY = 11

export function PlaySection() {
  const { m } = useI18n()
  const t = m.landing.features.play
  const setup = m.play.setup
  const { ref, index, select } = useAutoCycle<HTMLUListElement>(PLAY_LEVELS.length, 2600, 2)
  const sans = useMemo(() => OPERA_MOVES.map(([san]) => san), [])
  const frames = useMemo(() => buildFrames(sans), [sans])
  const position = frames[COACH_PLY]!
  const last = position.move!
  const [, verdict, bestSan] = OPERA_MOVES[COACH_PLY - 1]!
  // The engine's preferred move in the position before 6.Bc4 (recorded by the review).
  const best = useMemo(() => new Chess(frames[COACH_PLY - 1]!.fen).move(bestSan), [frames, bestSan])
  const score = OPERA_EVALS[COACH_PLY]!
  const kind = badgeKindOf(verdict)
  const ratingLabel = (rating: PlayRating): string =>
    rating.kind === 'approximate' ? setup.rating.approximate(rating.min, rating.max) : rating.kind === 'calibrated' ? setup.rating.calibrated(rating.elo) : setup.rating.full

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="flex flex-col gap-8 lg:col-span-5">
        <SectionIntro index={4} kicker={t.kicker} title={t.title} body={t.body} id="feature-play" />
        <Reveal delay={80}>
          <ul ref={ref} className="flex flex-col gap-1.5" aria-label={setup.levelLabel}>
            {PLAY_LEVELS.map((level, i) => {
              const Icon = ICONS[level.id]
              const active = i === index
              return (
                <li key={level.id}>
                  <button
                    type="button"
                    onClick={() => select(i)}
                    aria-pressed={active}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-start transition-[background-color,border-color] duration-300 ${active ? 'border-secondary/50 bg-secondary/10' : 'border-transparent hover:bg-panel/50'}`}
                  >
                    <span className={`land-level grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${active ? 'bg-secondary text-on-secondary' : 'bg-elevated text-fg-muted'}`} data-level={i}>
                      <SmoothIcon icon={Icon} className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold">{setup.levels[level.id].name}</span>
                        <bdi dir="ltr" className="shrink-0 text-xs text-fg-subtle">
                          {ratingLabel(level.rating)}
                        </bdi>
                      </span>
                      <span className={`block text-sm text-fg-muted ${active ? '' : 'sr-only'}`}>{setup.levels[level.id].description}</span>
                    </span>
                    <span className="flex h-6 items-end gap-0.5" aria-hidden="true">
                      {PLAY_LEVELS.map((_, bar) => (
                        <span key={bar} className={`w-1 rounded-full transition-colors ${bar <= i ? (active ? 'bg-secondary' : 'bg-fg-subtle') : 'bg-line'}`} style={{ height: `${30 + bar * 17}%` }} />
                      ))}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Reveal>
      </div>

      <Reveal className="lg:col-span-7" delay={140}>
        <div className="land-panel relative rounded-[32px] p-4 sm:p-6">
          <div className="mx-auto flex max-w-[540px] items-stretch gap-2 sm:gap-3">
            <DemoEvalBar score={score} label={`${t.coach}: ${formatScore(score)}`} />
            <DemoBoard
              pieces={position.pieces}
              highlights={[{ square: last.from, tone: 'move' }, { square: last.to, tone: 'move' }]}
              arrows={[{ from: best.from, to: best.to, tone: 'hint' }]}
              label={t.boardLabel}
              className="min-w-0 flex-1 overflow-hidden rounded-2xl"
            />
          </div>
          <div className="mx-auto mt-4 grid max-w-[540px] gap-x-8 gap-y-3 rounded-2xl border border-line/80 bg-panel/90 p-4 sm:grid-cols-2">
            <p className="flex items-center justify-between sm:col-span-2 text-xs font-bold tracking-wider text-fg-subtle uppercase">
              {t.coach}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/12 px-2 py-0.5 text-[10px] text-secondary normal-case">
                <span className="land-pulse size-1.5 rounded-full bg-secondary" aria-hidden="true" />
                {t.coachOn}
              </span>
            </p>
            <div className="flex items-center gap-3">
              <MoveClassificationBadge kind={kind} label={m.review.summary.categories[verdict as keyof typeof m.review.summary.categories]} size={26} />
              <bdi dir="ltr" className="font-notation font-bold">
                6. {last.san}
              </bdi>
              <span className="text-sm text-fg-muted">{m.review.summary.categories[verdict as keyof typeof m.review.summary.categories]}</span>
            </div>
            <div className="flex items-center gap-3 border-t border-line/70 pt-3 sm:border-t-0 sm:pt-0">
              <MoveClassificationBadge kind="best" label={t.bestMove} size={26} />
              <span className="text-sm text-fg-muted">{t.bestMove}</span>
              <bdi dir="ltr" className="ms-auto font-notation font-bold text-secondary">
                6. {best.san}
              </bdi>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  )
}
