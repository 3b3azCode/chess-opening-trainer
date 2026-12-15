/**
 * 06 Progress & mastery: the dashboard's building blocks with DEMONSTRATION numbers, labelled as
 * such on the panel. Colours follow the app's mastery scale (one hue, src/components/progress).
 */
import { ArrowRight, CalendarClock, Target } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { LEVEL_FILL, LEVEL_ORDER } from '@/components/progress/progress.colors'
import { useI18n } from '@/i18n'
import type { MasteryLevel } from '@/progress'
import { buildFrames } from '../demo/demo-line'
import { DemoBoard } from '../demo/DemoBoard'
import { LIBRARY_LINES } from '../demo/lines'
import { Reveal } from '../Reveal'
import { useSeen } from '../useSeen'
import { SectionIntro } from './SectionIntro'

/** Demonstration data (not a real user's results). */
const DEMO_LEVELS: Readonly<Record<MasteryLevel, number>> = { mastered: 24, reviewing: 18, learning: 11, new: 9 }
const DEMO_MASTERY = 68
const DEMO_DUE = 7
const DEMO_RECALL = 82
const DEMO_ACTIVITY = [12, 20, 8, 26, 18, 31, 14]

export function ProgressSection() {
  const { m } = useI18n()
  const t = m.landing.features.progress
  const total = Object.values(DEMO_LEVELS).reduce((a, b) => a + b, 0)
  const { ref, seen } = useSeen<HTMLDivElement>()
  const cards = useMemo(() => (['twoKnights', 'evans', 'friedLiver'] as const).map((id) => buildFrames(LIBRARY_LINES[id]).at(-1)!), [])
  const peak = Math.max(...DEMO_ACTIVITY)

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-5">
        <SectionIntro index={6} kicker={t.kicker} title={t.title} body={t.body} id="feature-progress" />
      </div>
      <Reveal className="lg:col-span-7" delay={120}>
        <div ref={ref} className={`land-panel relative rounded-[32px] p-5 sm:p-7 ${seen ? 'is-seen' : ''}`}>
          <span className="absolute -top-3 end-6 rounded-full border border-warning/40 bg-panel px-3 py-1 text-[11px] font-bold tracking-wide text-warning">
            {m.landing.features.demoData}
          </span>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-sm font-semibold text-fg-muted">{t.mastery}</p>
              <p className="mt-1 font-notation text-6xl font-extrabold tracking-tight tabular-nums">
                {DEMO_MASTERY}
                <span className="text-3xl text-fg-subtle">%</span>
              </p>
              <div className="mt-4 flex h-3 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label={`${t.mastery}: ${LEVEL_ORDER.map((level) => `${m.progress.levels[level]} ${DEMO_LEVELS[level]}`).join(', ')}`}>
                {LEVEL_ORDER.map((level) => (
                  <span key={level} className="land-grow h-full origin-left rtl:origin-right" style={{ width: `${(DEMO_LEVELS[level] / total) * 100}%`, background: LEVEL_FILL[level] }} />
                ))}
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-fg-muted">
                {LEVEL_ORDER.map((level) => (
                  <li key={level} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ background: LEVEL_FILL[level] }} aria-hidden="true" />
                    {m.progress.levels[level]}
                    <span className="ms-auto font-semibold text-fg tabular-nums">{DEMO_LEVELS[level]}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col">
              <p className="flex items-center gap-2 text-sm font-semibold text-fg-muted">
                <SmoothIcon icon={CalendarClock} className="size-4" />
                {t.due}
              </p>
              <p className="mt-1 text-2xl font-bold">{t.dueCount(DEMO_DUE)}</p>
              <div className="relative mt-4 h-32" aria-hidden="true">
                {cards.map((frame, i) => (
                  <div key={i} className="land-fan absolute top-0 w-24 rounded-xl border border-line bg-panel p-1 shadow-xl" style={{ insetInlineStart: `${i * 28}%`, '--fan': `${(i - 1) * 7}deg` } as CSSProperties}>
                    <DemoBoard pieces={frame.pieces} label="" className="overflow-hidden rounded-lg" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-7 grid gap-4 border-t border-line/70 pt-6 sm:grid-cols-[1fr_1.1fr]">
            <div>
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-semibold text-fg-muted">{t.activity}</p>
                <p className="text-sm">
                  <span className="text-fg-muted">{t.recall} </span>
                  <span className="font-bold tabular-nums">{DEMO_RECALL}%</span>
                </p>
              </div>
              <div className="mt-3 flex h-20 items-end gap-2" role="img" aria-label={`${t.activity}: ${DEMO_ACTIVITY.join(', ')}`}>
                {DEMO_ACTIVITY.map((value, i) => (
                  <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="land-bar w-full rounded-t-[4px] bg-secondary/80" style={{ height: `calc(${(value / peak).toFixed(3)} * (100% - 1rem))`, transitionDelay: `${i * 60}ms` }} />
                    <span className="text-[10px] text-fg-subtle">{t.days[i]}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col justify-center rounded-2xl bg-secondary/10 p-4">
              <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-secondary uppercase">
                <SmoothIcon icon={Target} className="size-3.5" />
                {t.next}
              </p>
              <p className="mt-2 flex items-center gap-2 font-semibold">
                {t.nextItem}
                <SmoothIcon icon={ArrowRight} className="size-4 shrink-0 rtl:-scale-x-100" />
              </p>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  )
}
