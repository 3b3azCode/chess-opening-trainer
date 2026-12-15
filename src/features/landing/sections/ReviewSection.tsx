/**
 * 05 Game review: a recorded, real review of the Opera Game (see demo/opera-review.ts). Key
 * moments drive the board, the evaluation bar and the graph; nothing here is invented.
 */
import { ArrowRight, FileText, Globe } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import { formatScore, whiteShare } from '@/engine/score'
import { useI18n } from '@/i18n'
import { badgeKindOf } from '@/review/badges'
import type { MoveCategory } from '@/review/review.types'
import { buildFrames, moveLabel, squareXY } from '../demo/demo-line'
import { DemoBoard } from '../demo/DemoBoard'
import { DemoEvalBar } from '../demo/DemoEvalBar'
import { CLASSIFICATION_BADGES } from '@/themes/classification'
import { REVIEW_MOMENTS } from '../demo/lines'
import { OPERA_ACCURACY, OPERA_EVALS, OPERA_MOVES, OPERA_REVIEW_META } from '../demo/opera-review'
import { useAutoCycle } from '../demo/useAutoCycle'
import { GHOST_CTA } from '../landing.styles'
import { Reveal } from '../Reveal'
import { useSeen } from '../useSeen'
import { SectionIntro } from './SectionIntro'

const GRAPH_W = 600
const GRAPH_H = 110

function graphPath(): { line: string; area: string } {
  const step = GRAPH_W / (OPERA_EVALS.length - 1)
  const points = OPERA_EVALS.map((score, i) => [i * step, GRAPH_H * (1 - whiteShare(score))] as const)
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  return { line, area: `${line} L${GRAPH_W} ${GRAPH_H} L0 ${GRAPH_H} Z` }
}

function AccuracyRing({ value, label, tone }: { value: number; label: string; tone: 'light' | 'dark' }) {
  const radius = 26
  const circumference = 2 * Math.PI * radius
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={radius} fill="none" stroke="var(--color-line)" strokeWidth="6" />
        <circle
          className="land-ring"
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={tone === 'light' ? 'var(--color-fg)' : 'var(--color-fg-subtle)'}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          style={{ '--ring-off': `${circumference * (1 - value / 100)}`, '--ring-full': `${circumference}` } as CSSProperties}
        />
      </svg>
      <div>
        <p className="font-notation text-2xl font-bold tabular-nums">{value.toFixed(1)}</p>
        <p className="text-xs text-fg-muted">{label}</p>
      </div>
    </div>
  )
}

export function ReviewSection() {
  const { m } = useI18n()
  const t = m.landing.features.review
  const categories = m.review.summary.categories
  const sans = useMemo(() => OPERA_MOVES.map(([san]) => san), [])
  const frames = useMemo(() => buildFrames(sans), [sans])
  const path = useMemo(graphPath, [])
  const { ref, index, select } = useAutoCycle<HTMLDivElement>(REVIEW_MOMENTS.length, 3200)
  const { ref: graphRef, seen } = useSeen<HTMLDivElement>()
  const ply = REVIEW_MOMENTS[index]!
  const frame = frames[ply]!
  const move = frame.move!
  const [, category, bestSan] = OPERA_MOVES[ply - 1]!
  const label = (c: MoveCategory): string => categories[c as keyof typeof categories] ?? c
  const san = moveLabel(ply, move.san)
  const [bx, by] = squareXY(move.to)
  const score = OPERA_EVALS[ply]!

  return (
    <div className="flex flex-col gap-12">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <SectionIntro index={5} kicker={t.kicker} title={t.title} body={t.body} id="feature-review">
            <Link to="/analysis" className={`${GHOST_CTA} mt-7 h-12 px-6 text-sm`}>
              {t.tryIt}
              <SmoothIcon icon={ArrowRight} className="size-4 rtl:-scale-x-100" />
            </Link>
          </SectionIntro>
        </div>
        <Reveal className="flex flex-wrap items-end gap-2 lg:col-span-5 lg:justify-end" delay={80}>
          {[
            { icon: Globe, label: t.sources.chesscom },
            { icon: Globe, label: t.sources.lichess },
            { icon: FileText, label: t.sources.pgn },
          ].map(({ icon: Icon, label: name }) => (
            <span key={name} className="inline-flex items-center gap-2 rounded-full border border-line/80 bg-panel/50 px-4 py-2 text-sm font-semibold">
              <SmoothIcon icon={Icon} className="size-4 text-fg-subtle" />
              {name}
            </span>
          ))}
        </Reveal>
      </div>

      <Reveal delay={120}>
        <div ref={ref} className="land-panel overflow-hidden rounded-[32px]">
          <div className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 lg:p-8">
            <div className="mx-auto flex w-full max-w-[500px] items-stretch gap-2 self-center sm:gap-3">
              <DemoEvalBar score={score} label={`${san}: ${formatScore(score)}`} />
              <div className="relative min-w-0 flex-1">
                <DemoBoard pieces={frame.pieces} highlights={[{ square: move.from, tone: 'move' }, { square: move.to, tone: 'move' }]} label={t.boardLabel(san)} className="overflow-hidden rounded-2xl" />
                <span
                  key={ply}
                  className="land-badge-pop pointer-events-none absolute"
                  dir="ltr"
                  style={{ left: `${(bx + 1) * 12.5}%`, top: `${by * 12.5}%`, transform: 'translate(-60%, -40%)' }}
                >
                  <MoveClassificationBadge kind={badgeKindOf(category)} label={label(category)} size={26} className="shadow-lg" />
                </span>
              </div>
            </div>

            <div className="flex min-w-0 flex-col justify-center gap-6">
              <div>
                <p className="text-sm font-semibold text-fg-muted">{t.game}</p>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <AccuracyRing value={OPERA_ACCURACY.w} label={`${t.players.white} · ${t.accuracy}`} tone="light" />
                  <AccuracyRing value={OPERA_ACCURACY.b} label={`${t.players.black} · ${t.accuracy}`} tone="dark" />
                </div>
                <p className="mt-3 text-xs text-fg-subtle">{t.accuracyNote}</p>
              </div>

              <div key={ply} className="land-card-swap rounded-2xl border border-line/70 bg-app/40 p-4" aria-live="polite">
                <div className="flex items-center gap-3">
                  <MoveClassificationBadge kind={badgeKindOf(category)} label={label(category)} size={28} />
                  <p className="font-semibold">
                    <bdi dir="ltr" className="font-notation">
                      {san}
                    </bdi>{' '}
                    · {label(category)}
                  </p>
                  <bdi dir="ltr" className="ms-auto font-notation text-sm text-fg-muted">
                    {formatScore(score)}
                  </bdi>
                </div>
                {bestSan !== move.san && (
                  <p className="mt-2 text-sm text-fg-muted">
                    {m.review.moves.bestWas(bestSan)}
                  </p>
                )}
              </div>

              <div role="group" aria-label={t.graph} className="flex flex-wrap gap-1.5">
                {REVIEW_MOMENTS.map((moment, i) => {
                  const [momentSan, momentCategory] = OPERA_MOVES[moment - 1]!
                  return (
                    <button
                      key={moment}
                      type="button"
                      onClick={() => select(i)}
                      aria-pressed={i === index}
                      aria-label={t.moveLabel(moveLabel(moment, momentSan), label(momentCategory))}
                      className={`inline-flex items-center gap-1.5 min-h-9 rounded-full border px-3 py-1 transition-colors pointer-coarse:min-h-11 ${i === index ? 'border-secondary/60 bg-secondary/10' : 'border-line/70 hover:bg-panel/60'}`}
                    >
                      <MoveClassificationBadge kind={badgeKindOf(momentCategory)} label="" size={16} />
                      <bdi dir="ltr" className="font-notation text-xs font-semibold">
                        {moveLabel(moment, momentSan)}
                      </bdi>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div ref={graphRef} className="border-t border-line/70 bg-app/30 px-4 pt-4 pb-3 sm:px-8">
            <svg viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`} preserveAspectRatio="none" className={`land-graph h-24 w-full ${seen ? 'is-drawn' : ''}`} role="img" aria-label={t.graph}>
              <rect width={GRAPH_W} height={GRAPH_H} fill="#2b2b2b" opacity="0.55" />
              <path d={path.area} fill="#f2f2f2" opacity="0.9" className="land-graph-area" />
              <line x1="0" x2={GRAPH_W} y1={GRAPH_H / 2} y2={GRAPH_H / 2} stroke="var(--color-fg-subtle)" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              {REVIEW_MOMENTS.map((moment) => {
                const x = (moment / (OPERA_EVALS.length - 1)) * GRAPH_W
                const [, c] = OPERA_MOVES[moment - 1]!
                const color = CLASSIFICATION_BADGES[badgeKindOf(c)].background
                return <line key={moment} x1={x} x2={x} y1="0" y2={GRAPH_H} stroke={color} strokeWidth={moment === ply ? 3 : 1.5} opacity={moment === ply ? 1 : 0.55} vectorEffect="non-scaling-stroke" />
              })}
            </svg>
            <p className="mt-2 text-xs text-fg-subtle">{t.provenance(`${OPERA_REVIEW_META.depth}–${OPERA_REVIEW_META.verifyDepth}`)}</p>
          </div>
        </div>
      </Reveal>
    </div>
  )
}
