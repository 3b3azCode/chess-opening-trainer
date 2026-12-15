/**
 * Hero: the promise on one side, a living product moment on the other. The board replays the
 * Giuoco Piano main line from the built-in Italian Game repertoire (validated by chess.js and a
 * test), with the next move hinted by an arrow and a coach card explaining each move.
 */
import { ArrowRight, BookOpen, ChevronDown, Cpu, Languages, Repeat } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useMemo, useRef } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { buildFrames, moveLabel } from './demo/demo-line'
import { HERO_LINE } from './demo/lines'
import { DemoBoard } from './demo/DemoBoard'
import type { DemoArrow, DemoHighlight } from './demo/DemoBoard'
import { useDemoPlayer } from './demo/useDemoPlayer'
import { GHOST_CTA, PRIMARY_CTA } from './landing.styles'
import { SECTION_IDS, scrollToSection } from './scroll'

/** Still frame for reduced motion: after 3...Bc5, the position that names the opening. */
const STATIC_FRAME = 6

export function LandingHero() {
  const { m } = useI18n()
  const hero = m.landing.hero
  const frames = useMemo(() => buildFrames(HERO_LINE), [])
  const { ref: stageRef, index, reduced } = useDemoPlayer<HTMLDivElement>({ count: frames.length, stepMs: 2300, holdMs: 2400, staticIndex: STATIC_FRAME })
  const frame = frames[index]!
  const next = frames[index + 1]?.move ?? null
  const tiltRef = useRef<HTMLDivElement>(null)

  const highlights: DemoHighlight[] = []
  const arrows: DemoArrow[] = []
  if (frame.move !== null) highlights.push({ square: frame.move.from, tone: 'move' }, { square: frame.move.to, tone: 'move' })
  // The Italian bishop's target: shown while the bishop has just arrived on c4 and after Black's reply.
  if (frame.ply === 5 || frame.ply === 6) {
    highlights.push({ square: 'f7', tone: 'bad' })
    arrows.push({ from: 'c4', to: 'f7', tone: 'bad' })
  }
  if (next !== null && !reduced) arrows.push({ from: next.from, to: next.to, tone: 'hint' })

  // The stage tilts a few degrees (fine pointers only, never for reduced motion). The angles are set
  // on the stage itself and measured against the window: styling the section restyled the whole hero,
  // and reading its box forced a layout, on every mouse move, which made the pointer light stutter.
  const onPointerMove = (event: PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== 'mouse' || reduced) return
    const stage = tiltRef.current
    if (stage === null) return
    const x = event.clientX / window.innerWidth
    const y = event.clientY / window.innerHeight
    stage.style.setProperty('--tilt-x', `${((0.5 - y) * 6).toFixed(2)}deg`)
    stage.style.setProperty('--tilt-y', `${((x - 0.5) * 8).toFixed(2)}deg`)
  }

  const note = hero.demo.notes[frame.ply] ?? ''
  const label = frame.move === null ? hero.demo.start : moveLabel(frame.ply, frame.move.san)

  return (
    <section onPointerMove={onPointerMove} aria-labelledby="hero-title" className="land-hero relative isolate overflow-hidden">
      <div className="land-hero-light" aria-hidden="true" />
      <div className="mx-auto grid min-h-[calc(100svh-64px)] max-w-7xl items-center gap-12 px-4 pt-8 pb-14 sm:px-8 lg:min-h-[calc(100svh-72px)] lg:grid-cols-[1.08fr_0.92fr] lg:gap-14 lg:pt-4 lg:pb-10">
        <div className="relative z-10 flex flex-col items-start">
          <p className="land-rise inline-flex items-center gap-2.5 rounded-full border border-line/80 bg-panel/50 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-fg-muted backdrop-blur" style={{ '--d': '0ms' } as CSSProperties}>
            <span className="land-pulse size-1.5 rounded-full bg-secondary" aria-hidden="true" />
            {hero.eyebrow}
          </p>
          <h1 id="hero-title" className="land-display mt-6 text-[clamp(2.75rem,min(6.4vw,10.4svh),5.75rem)]">
            <span className="land-rise block" style={{ '--d': '90ms' } as CSSProperties}>
              {hero.titleTop}
            </span>
            <span className="land-rise land-gradient-text -mb-[0.22em] block pb-[0.22em]" style={{ '--d': '200ms' } as CSSProperties}>
              {hero.titleBottom}
            </span>
          </h1>
          <p className="land-rise mt-8 max-w-[34rem] text-lg leading-relaxed text-fg-muted sm:text-xl" style={{ '--d': '320ms' } as CSSProperties}>
            {hero.body}
          </p>
          <div className="land-rise mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row" style={{ '--d': '420ms' } as CSSProperties}>
            <Link data-magnetic to="/signup" className={`${PRIMARY_CTA} h-13 px-7 text-base`}>
              {hero.primary}
              <SmoothIcon icon={ArrowRight} className="land-cta-arrow size-4 rtl:-scale-x-100" />
            </Link>
            <a
              href={`#${SECTION_IDS.features}`}
              onClick={(event) => {
                event.preventDefault()
                scrollToSection(SECTION_IDS.features)
              }}
              className={`${GHOST_CTA} h-13 px-7 text-base`}
            >
              {hero.secondary}
              <SmoothIcon icon={ChevronDown} className="size-4" />
            </a>
          </div>
          <ul className="land-rise mt-8 grid lg:mt-10 gap-x-7 gap-y-3 text-sm text-fg-muted sm:grid-cols-[auto_auto] xl:grid-cols-3" style={{ '--d': '540ms' } as CSSProperties}>
            {[
              { icon: Cpu, text: hero.facts.engine },
              { icon: Repeat, text: hero.facts.memory },
              { icon: Languages, text: hero.facts.languages },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary/12 text-secondary">
                  <SmoothIcon icon={Icon} className="size-3.5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div ref={stageRef} className="land-stage relative z-0 mx-auto w-full max-w-[560px] lg:me-0 lg:max-w-[min(100%,calc(100svh-22rem))]">
          <div ref={tiltRef} className="land-stage-inner relative">
            <div className="land-board-glow" aria-hidden="true" />
            <div className="land-board-frame relative rounded-[22px] border border-white/10 bg-gradient-to-b from-white/10 to-white/[0.02] p-2.5 shadow-2xl sm:p-3">
              <DemoBoard pieces={frame.pieces} highlights={highlights} arrows={arrows} label={hero.demo.boardLabel} className="overflow-hidden rounded-[14px]" />
            </div>

            <div className="land-float-a absolute -top-5 start-3 flex items-center gap-2 rounded-full border border-line/80 bg-panel/80 px-3.5 py-2 text-xs font-semibold shadow-xl backdrop-blur-md sm:-top-6 sm:start-8">
              <span className="rounded-full bg-secondary/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-secondary uppercase">{hero.demo.tag}</span>
              {hero.demo.line}
            </div>

            <div className="land-float-b relative mt-4 w-full rounded-2xl border border-line/80 bg-panel/85 p-4 shadow-2xl backdrop-blur-xl" aria-live="off">
              <div key={frame.ply} className="land-card-swap">
                <div className="flex items-center justify-between gap-3">
                  <bdi dir="ltr" className="font-notation text-lg font-bold tracking-tight">
                    {label}
                  </bdi>
                  {frame.move !== null && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/12 px-2.5 py-1 text-[11px] font-semibold text-secondary">
                      <SmoothIcon icon={BookOpen} className="size-3" />
                      {hero.demo.book}
                    </span>
                  )}
                </div>
                {/* Two lines are reserved, so the card keeps its height from move to move. */}
                <p className="mt-2 min-h-10 text-sm leading-snug text-fg-muted">{note}</p>
              </div>
              <ol dir="ltr" className="mt-3 flex flex-wrap gap-x-1.5 gap-y-1 border-t border-line/70 pt-3 font-notation text-xs text-fg-subtle" aria-hidden="true">
                {HERO_LINE.map((san, i) => (
                  <li key={san + i} className={`rounded px-1 py-0.5 transition-colors ${i + 1 === frame.ply ? 'bg-secondary/15 font-bold text-fg' : i + 1 < frame.ply ? 'text-fg-muted' : ''}`}>
                    {i % 2 === 0 ? `${i / 2 + 1}.${san}` : san}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
