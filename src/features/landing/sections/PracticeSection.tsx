/** 03 Practice & recall: the four training modes and a live "find the move" exchange. */
import { Brain, Check, RotateCcw, X } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useMemo, useState } from 'react'
import { useI18n } from '@/i18n'
import type { TrainingMode } from '@/training/training.types'
import { buildFrames } from '../demo/demo-line'
import { DemoBoard } from '../demo/DemoBoard'
import type { DemoHighlight } from '../demo/DemoBoard'
import { HERO_LINE, PRACTICE_BASE, PRACTICE_RIGHT, PRACTICE_WRONG } from '../demo/lines'
import { useDemoPlayer } from '../demo/useDemoPlayer'
import { Reveal } from '../Reveal'
import { SectionIntro } from './SectionIntro'

const MODES: readonly TrainingMode[] = ['learn', 'guided', 'drill', 'review']
/** prompt → wrong try → back to the position → the line move. */
type Phase = 'prompt' | 'wrong' | 'retry' | 'right'
const PHASES: readonly Phase[] = ['prompt', 'wrong', 'retry', 'right']

export function PracticeSection() {
  const { m } = useI18n()
  const t = m.landing.features.practice
  const [mode, setMode] = useState<TrainingMode>('guided')
  const { base, wrong, right } = useMemo(
    () => ({
      base: buildFrames(PRACTICE_BASE).at(-1)!,
      wrong: buildFrames([...PRACTICE_BASE, PRACTICE_WRONG]).at(-1)!,
      right: buildFrames([...PRACTICE_BASE, PRACTICE_RIGHT]).at(-1)!,
    }),
    [],
  )
  const { ref, index } = useDemoPlayer<HTMLDivElement>({ count: PHASES.length, stepMs: 2000, holdMs: 1600, staticIndex: 3 })
  const phase = PHASES[index]!
  const frame = phase === 'wrong' ? wrong : phase === 'right' ? right : base
  const highlights: DemoHighlight[] =
    phase === 'wrong' ? [{ square: wrong.move!.from, tone: 'warn' }, { square: wrong.move!.to, tone: 'warn' }]
    : phase === 'right' ? [{ square: right.move!.from, tone: 'good' }, { square: right.move!.to, tone: 'good' }]
    : []
  const done = phase === 'right' ? PRACTICE_BASE.length + 1 : PRACTICE_BASE.length
  const total = HERO_LINE.length

  const status =
    phase === 'wrong' ? { icon: X, text: t.wrong, tone: 'text-warning bg-warning/12' }
    : phase === 'right' ? { icon: Check, text: t.right, tone: 'text-success bg-success/12' }
    : phase === 'retry' ? { icon: RotateCcw, text: t.prompt, tone: 'text-fg-muted bg-fg/6' }
    : { icon: Brain, text: t.prompt, tone: 'text-fg-muted bg-fg/6' }
  const StatusIcon = status.icon

  return (
    <div className="flex flex-col gap-8 lg:gap-12">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <SectionIntro index={3} kicker={t.kicker} title={t.title} body={t.body} id="feature-practice" />
        </div>
        <Reveal className="flex flex-col justify-end lg:col-span-6" delay={100}>
          <div role="group" aria-label={m.landing.features.practice.kicker} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {MODES.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                aria-pressed={mode === id}
                className={`rounded-2xl border px-3 py-3 text-sm font-semibold transition-colors ${mode === id ? 'border-secondary/60 bg-secondary/10 text-fg' : 'border-line/70 text-fg-muted hover:text-fg'}`}
              >
                {m.training.modes[id]}
              </button>
            ))}
          </div>
          <p key={mode} className="land-card-swap mt-4 min-h-12 text-fg-muted" aria-live="polite">
            {m.training.modeDescriptions[mode]}
          </p>
        </Reveal>
      </div>

      <Reveal delay={150}>
        <div ref={ref} className="land-panel grid grid-cols-1 items-center gap-8 rounded-[32px] p-4 sm:p-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <div className={`land-quiz relative mx-auto w-full max-w-[460px] ${phase === 'wrong' ? 'is-shake' : ''}`}>
            <DemoBoard pieces={frame.pieces} highlights={highlights} label={t.boardLabel} className="overflow-hidden rounded-2xl shadow-xl" />
          </div>
          <div className="flex flex-col gap-6">
            <div key={phase} className={`land-card-swap flex items-start gap-3 rounded-2xl px-4 py-3.5 ${status.tone}`}>
              <SmoothIcon icon={StatusIcon} className="mt-0.5 size-5 shrink-0" />
              <p className="font-semibold">{status.text}</p>
            </div>
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-fg-muted">{t.progress(done, total)}</span>
                <bdi dir="ltr" className="font-notation text-xs text-fg-subtle">
                  {phase === 'right' ? '4.c3' : '4.?'}
                </bdi>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-elevated">
                <div className="h-full rounded-full bg-secondary transition-[width] duration-700 ease-out" style={{ width: `${(done / total) * 100}%` }} />
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border border-line/70 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary/12 text-secondary">
                <SmoothIcon icon={Brain} className="size-5" />
              </span>
              <div>
                <p className="font-semibold">{t.smart}</p>
                <p className="mt-1 text-sm text-fg-muted">{t.smartBody}</p>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  )
}
