/** 02 Interactive learning: a lesson rail beside a board that shows the recommended move. */
import { Lightbulb } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useMemo } from 'react'
import { useI18n } from '@/i18n'
import { buildFrames, moveLabel } from '../demo/demo-line'
import { DemoBoard } from '../demo/DemoBoard'
import type { DemoArrow, DemoHighlight } from '../demo/DemoBoard'
import { LEARN_FIRST_PLY, LEARN_LINE } from '../demo/lines'
import { useAutoCycle } from '../demo/useAutoCycle'
import { Reveal } from '../Reveal'
import { SectionIntro } from './SectionIntro'

export function LearnSection() {
  const { m } = useI18n()
  const t = m.landing.features.learn
  const frames = useMemo(() => buildFrames(LEARN_LINE), [])
  const steps = t.steps.length
  const { ref, index, select } = useAutoCycle<HTMLDivElement>(steps, 3600)
  // The board shows the position BEFORE the step's move, with that move as the recommendation.
  const ply = LEARN_FIRST_PLY + index
  const before = frames[ply - 1]!
  const move = frames[ply]!.move!
  const arrows: DemoArrow[] = [{ from: move.from, to: move.to, tone: 'hint' }]
  const highlights: DemoHighlight[] = [{ square: move.from, tone: 'good' }]
  if (move.san.includes('f7') || index === 0) highlights.push({ square: 'f7', tone: 'bad' })

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="lg:order-2 lg:col-span-5">
        <SectionIntro index={2} kicker={t.kicker} title={t.title} body={t.body} id="feature-learn" />
      </div>
      <Reveal className="lg:order-1 lg:col-span-7" delay={100}>
        <div ref={ref} className="grid grid-cols-1 gap-5 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="land-panel rounded-[28px] p-3 sm:p-4">
            <DemoBoard pieces={before.pieces} arrows={arrows} highlights={highlights} label={t.boardLabel} coordinates className="overflow-hidden rounded-2xl" />
          </div>
          <ol className="relative flex flex-col gap-1.5" aria-label={t.stepsLabel}>
            <span className="absolute inset-y-4 start-[19px] w-px bg-line" aria-hidden="true" />
            {t.steps.map((note, i) => {
              const step = frames[LEARN_FIRST_PLY + i]!.move!
              const active = i === index
              return (
                <li key={step.san + i} className="relative">
                  <button
                    type="button"
                    onClick={() => select(i)}
                    aria-current={active ? 'step' : undefined}
                    className={`flex w-full items-start gap-3 rounded-2xl px-2 py-2.5 text-start transition-colors ${active ? 'bg-panel/80 shadow-lg' : 'hover:bg-panel/40'}`}
                  >
                    <span
                      className={`relative z-10 grid size-[22px] shrink-0 place-items-center rounded-full border-2 text-[10px] font-bold transition-colors ${
                        active ? 'border-secondary bg-secondary text-on-secondary' : i < index ? 'border-secondary bg-panel text-secondary' : 'border-line bg-app text-fg-subtle'
                      }`}
                      style={{ marginInlineStart: 8 }}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <bdi dir="ltr" className={`font-notation text-sm font-bold ${active ? 'text-fg' : 'text-fg-muted'}`}>
                        {moveLabel(LEARN_FIRST_PLY + i, step.san)}
                      </bdi>
                      <span className={`collapse-body ${active ? 'is-open' : ''}`}>
                        <span className="min-h-0 overflow-hidden">
                          <span className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-secondary">
                            <SmoothIcon icon={Lightbulb} className="size-3" />
                            {t.recommended}
                          </span>
                          <span className="mt-1 block text-sm leading-snug text-fg-muted">{note}</span>
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      </Reveal>
    </div>
  )
}
