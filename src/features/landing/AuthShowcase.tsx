/**
 * Decorative side panel of the sign-in and sign-up pages (wide screens only): the hero's demo
 * line playing on a tilted board, a route-specific headline and the product's real facts.
 */
import { Check } from 'lucide-react'
import { useMemo } from 'react'
import { useI18n } from '@/i18n'
import { buildFrames, moveLabel } from './demo/demo-line'
import { DemoBoard } from './demo/DemoBoard'
import { HERO_LINE } from './demo/lines'
import { useDemoPlayer } from './demo/useDemoPlayer'

export function AuthShowcase({ variant }: { variant: 'login' | 'signup' }) {
  const { m } = useI18n()
  const copy = m.landing.auth[variant]
  const facts = m.landing.hero.facts
  const frames = useMemo(() => buildFrames(HERO_LINE), [])
  const { ref, index } = useDemoPlayer<HTMLDivElement>({ count: frames.length, stepMs: 2000, holdMs: 2600, staticIndex: 6 })
  const frame = frames[index]!
  const move = frame.move

  return (
    <aside aria-label={m.landing.auth.showcaseLabel} className="auth-showcase relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-center">
      <div className="land-hero-light pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative mx-auto flex w-full max-w-[520px] flex-col gap-12 px-10 py-12">
        <div ref={ref} className="land-stage mx-auto w-full max-w-[min(340px,42vh)]" aria-hidden="true">
          <div className="land-stage-inner relative">
            <div className="land-board-glow absolute -inset-10 rounded-[40px]" />
            <div className="land-board-frame relative rounded-[22px] p-2.5">
              <DemoBoard pieces={frame.pieces} highlights={move === null ? [] : [{ square: move.from, tone: 'move' }, { square: move.to, tone: 'move' }]} label="" className="overflow-hidden rounded-[14px]" />
            </div>
            {move !== null && (
              <span className="land-float-a absolute -top-4 -start-4 rounded-full border border-line/80 bg-panel/90 px-3.5 py-1.5 font-notation text-sm font-bold shadow-xl backdrop-blur" dir="ltr">
                {moveLabel(index, move.san)}
              </span>
            )}
          </div>
        </div>
        <div>
          <h2 key={variant} className="land-display text-[clamp(2rem,3vw,2.8rem)]">
            {copy.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">{copy.body}</p>
          <ul className="mt-7 flex flex-col gap-3">
            {[facts.engine, facts.memory, facts.languages].map((fact) => (
              <li key={fact} className="flex items-center gap-3 font-medium">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/15 text-accent">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
                {fact}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  )
}
