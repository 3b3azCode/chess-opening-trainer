/**
 * Decorative side panel of the account pages (wide screens only). The board answers the form:
 * White opens with 1.e4, and each completed field plays the next moves until the Italian Game
 * stands on the board. Clearing a field takes them back. Reduced motion jumps to the position.
 */
import { useEffect, useMemo, useState } from 'react'
import { useAuthProgressStore } from '@/features/account/auth-progress'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useI18n } from '@/i18n'
import { buildFrames } from './demo/demo-line'
import { HERO_LINE } from './demo/lines'
import { PerspectiveBoard } from './demo/PerspectiveBoard'
import { REDUCED_MOTION_QUERY } from './demo/useDemoPlayer'

/** 1.e4 e5 2.Nf3 Nc6 3.Bc4 */
const ITALIAN = HERO_LINE.slice(0, 5)
const STEP_MS = 620

/** Walks one ply at a time towards the target. */
function useWalk(target: number): number {
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY)
  const [ply, setPly] = useState(0)
  useEffect(() => {
    if (reduced || ply === target) return
    const timer = setTimeout(() => setPly(ply + Math.sign(target - ply)), STEP_MS)
    return () => clearTimeout(timer)
  }, [ply, target, reduced])
  return reduced ? target : ply
}

export function AuthShowcase({ variant }: { variant: 'login' | 'signup' }) {
  const { m } = useI18n()
  const copy = m.landing.auth[variant]
  const progress = useAuthProgressStore((state) => state.progress)
  const frames = useMemo(() => buildFrames(ITALIAN), [])
  const ply = useWalk(1 + Math.round(progress * (ITALIAN.length - 1)))
  const frame = frames[ply]!

  return (
    <aside aria-label={m.landing.auth.showcaseLabel} className="auth-showcase sticky top-3 m-3 hidden h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-[32px] lg:flex">
      <div key={variant} className="stagger relative z-10 flex flex-col items-start px-10 pt-12 xl:px-14 xl:pt-14">
        <h2 className="land-display max-w-[14ch] text-[clamp(2.4rem,4vw,4.25rem)]">{copy.title}</h2>
        <p className="mt-4 max-w-[42ch] text-lg leading-relaxed text-fg-muted">{copy.body}</p>
        <ol dir="ltr" aria-hidden="true" data-testid="auth-moves" data-ply={ply} className="mt-6 flex h-8 items-center gap-1 font-notation text-base font-semibold">
          {ITALIAN.slice(0, ply).map((san, index) => (
            <li key={san} className={`auth-move rounded-md px-2 py-1 ${index === ply - 1 ? 'bg-secondary/18 text-secondary' : 'text-fg-muted'}`}>
              {index % 2 === 0 ? `${index / 2 + 1}. ${san}` : san}
            </li>
          ))}
        </ol>
      </div>
      <div className="auth-stage" aria-hidden="true">
        <PerspectiveBoard pieces={frame.pieces} lastMove={frame.move} />
      </div>
    </aside>
  )
}
