import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { Logo } from '@/components/ui/Logo'
import { useI18n } from '@/i18n'
import { SPLASH_TIMING, browserLocalStorage, markSplashSeen, shouldShowSplash } from '@/utils/splash'

// 3x3 board, corners and centre on the dark (green) squares; the emblem is laid over the centre one.
const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const

/**
 * One-time startup splash (first visit only, see utils/splash.ts). Mounted next to the router in
 * main.tsx, so route changes never remount it. Timeline:
 * board squares pop in → the emblem lands in the centre → its white rook turns red → angry
 * slanted eyes open on it (with a small jolt) → the splash fades and scales into the app.
 * A click or any key skips straight to the exit. Decorative only: hidden from assistive tech,
 * which reads the app underneath.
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
      className={`splash fixed inset-0 z-[100] grid place-items-center bg-app ${phase === 'exit' ? 'is-exiting' : ''}`}
      aria-hidden="true"
      data-testid="startup-splash"
      onClick={() => setPhase('exit')}
    >
      <div className="splash-stage flex flex-col items-center gap-6" dir="ltr">
        <div className="relative">
          <div className="grid grid-cols-3 overflow-hidden rounded-2xl shadow-2xl ring-1 ring-black/20">
            {CELLS.map((index) => (
              <div
                key={index}
                style={{ '--i': index } as CSSProperties}
                className={`splash-cell size-[4.5rem] sm:size-[5.25rem] ${index % 2 === 0 ? 'bg-board-dark' : 'bg-board-light'}`}
              />
            ))}
          </div>
          {/* The emblem sits on the centre square, a little larger than it so the expression reads clearly. */}
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <Logo size={112} className="splash-emblem size-[6rem] drop-shadow-xl sm:size-[7rem]" rookClassName="splash-rook" detailClassName="splash-detail">
              {/* Angry eyes: slanted lids lower towards the centre, small pupils, heavy brows. */}
              <g className="splash-eyes">
                <path d="M15.9 22.7 21.6 25" stroke="#2a0607" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M32.1 22.7 26.4 25" stroke="#2a0607" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M16.9 24.4 21 26.1 20.8 27.9Q18.6 28.7 17.2 27.4Z" fill="#fff" />
                <path d="M31.1 24.4 27 26.1 27.2 27.9Q29.4 28.7 30.8 27.4Z" fill="#fff" />
                <circle cx="19.8" cy="27" r=".85" fill="#2a0607" />
                <circle cx="28.2" cy="27" r=".85" fill="#2a0607" />
              </g>
            </Logo>
          </div>
        </div>
        <p className="splash-title text-lg font-bold tracking-tight text-fg">{m.app.name}</p>
      </div>
    </div>
  )
}
