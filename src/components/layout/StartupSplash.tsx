import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { RookGlyph } from '@/components/ui/Logo'
import { useI18n } from '@/i18n'
import { SPLASH_TIMING, browserLocalStorage, markSplashSeen, shouldShowSplash } from '@/utils/splash'

// 3x3 board; corners and centre are green, the rook stands on the centre square.
const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const

// A few tiny embers thrown off by the transformation (offsets in px).
const EMBERS: readonly { dx: number; dy: number; delay: number }[] = [
  { dx: -46, dy: -58, delay: 0 },
  { dx: 44, dy: -64, delay: 40 },
  { dx: -62, dy: -14, delay: 80 },
  { dx: 60, dy: -22, delay: 20 },
  { dx: -24, dy: -76, delay: 110 },
  { dx: 26, dy: -84, delay: 70 },
  { dx: 6, dy: -66, delay: 140 },
]

/**
 * One-time startup splash: a dark chess character awakening (first visit only, see utils/splash.ts).
 * Mounted next to the router in main.tsx, so navigation never remounts it.
 *
 * Timeline (CSS keyframes `.splash-*` in index.css, total about 2.45s):
 *  0–0.45s   board squares and the calm, solid black rook appear
 *  0.75s     anticipation: the rook gathers itself (a slight squash)
 *  1.0s      it turns fiery crimson and springs up to about 118%, with a glow, a shadow pulse,
 *            a few embers, a red light spill on the board and a very small board impact
 *  1.3s      two solid black angular eyes snap open
 *  2.0s      exit: subtle scale + fade into the app (JS-driven; a click or any key skips to it)
 * Decorative only: hidden from assistive tech, which reads the app underneath.
 */
export function StartupSplash() {
  // Read once (the StrictMode double call of the initializer only reads); the flag is written in the effect.
  const [phase, setPhase] = useState<'show' | 'exit' | 'done'>(() => (shouldShowSplash(browserLocalStorage()) ? 'show' : 'done'))
  const { m } = useI18n()

  useEffect(() => {
    if (phase !== 'show') return
    markSplashSeen(browserLocalStorage())
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setPhase('exit'), reduced ? SPLASH_TIMING.reducedExitAt : SPLASH_TIMING.exitAt)
    const skip = () => setPhase('exit')
    window.addEventListener('keydown', skip)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', skip)
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'exit') return
    const timer = window.setTimeout(() => setPhase('done'), SPLASH_TIMING.doneAt - SPLASH_TIMING.exitAt)
    return () => window.clearTimeout(timer)
  }, [phase])

  if (phase === 'done') return null
  return (
    <div
      className={`splash fixed inset-0 z-[100] grid place-items-center ${phase === 'exit' ? 'is-exiting' : ''}`}
      aria-hidden="true"
      data-testid="startup-splash"
      onClick={() => setPhase('exit')}
    >
      <div className="splash-stage flex flex-col items-center gap-7" dir="ltr">
        <div className="splash-board relative">
          <div className="relative grid grid-cols-3 overflow-hidden rounded-xl shadow-2xl">
            {CELLS.map((index) => (
              <div
                key={index}
                style={{ '--i': index } as CSSProperties}
                className={`splash-cell size-[4.5rem] sm:size-[5.25rem] ${index % 2 === 0 ? 'bg-[#779556]' : 'bg-[#EBECD0]'}`}
              />
            ))}
            {/* Red light spill: reddens the centre and darkens the outer squares for a moment. */}
            <div className="splash-spill pointer-events-none absolute inset-0" />
          </div>

          {/* Character layer (not clipped by the board, so the rook can grow past its square). */}
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="splash-glow absolute size-40 rounded-full" />
            <div className="splash-pulse absolute size-24 rounded-full" />
            {EMBERS.map((ember, index) => (
              <span
                key={index}
                className="splash-ember absolute size-1 rounded-full"
                style={{ '--dx': `${ember.dx}px`, '--dy': `${ember.dy}px`, '--d': `${ember.delay}ms` } as CSSProperties}
              />
            ))}
            <RookGlyph className="splash-rook relative h-[4.1rem] w-auto sm:h-[4.9rem]" shapeClassName="splash-rook-shape">
              {/* Two solid black, narrow, angular eyes slanting down towards the centre. */}
              <g className="splash-eyes" fill="#090909">
                <path d="M16 22.8 23.3 26.4 22.7 28.4 17.7 26.3Z" />
                <path d="M32 22.8 24.7 26.4 25.3 28.4 30.3 26.3Z" />
              </g>
            </RookGlyph>
          </div>
        </div>
        <p className="splash-title text-lg font-bold tracking-tight">{m.app.name}</p>
      </div>
    </div>
  )
}
