/**
 * Closing call to action. The visitor sits at the board with White: when the scene scrolls into
 * view the Italian Game is played once, move by move, and stays there. Reduced motion shows the
 * finished position straight away.
 */
import { ArrowRight } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useI18n } from '@/i18n'
import { buildFrames } from '../demo/demo-line'
import { HERO_LINE } from '../demo/lines'
import { PerspectiveBoard } from '../demo/PerspectiveBoard'
import { REDUCED_MOTION_QUERY } from '../demo/useDemoPlayer'
import { GHOST_CTA, PRIMARY_CTA } from '../landing.styles'
import { Reveal } from '../Reveal'
import { useSeen } from '../useSeen'

/** 1.e4 e5 2.Nf3 Nc6 3.Bc4: the moves that make it the Italian Game. */
const ITALIAN = HERO_LINE.slice(0, 5)
const FIRST_MOVE_MS = 900
const STEP_MS = 1050

export function FinalCtaSection() {
  const { m } = useI18n()
  const t = m.landing.finalCta
  const frames = useMemo(() => buildFrames(ITALIAN), [])
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY)
  const { ref, seen } = useSeen<HTMLDivElement>()
  const [played, setPlayed] = useState(0)
  const ply = reduced ? ITALIAN.length : played
  const frame = frames[ply]!

  useEffect(() => {
    if (!seen || reduced || played >= ITALIAN.length) return
    const timer = setTimeout(() => setPlayed(played + 1), played === 0 ? FIRST_MOVE_MS : STEP_MS)
    return () => clearTimeout(timer)
  }, [seen, reduced, played])

  return (
    <section aria-labelledby="cta-title" className="final-cta relative isolate overflow-hidden">
      <div className="land-light" aria-hidden="true" />
      <Reveal className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 pt-20 text-center sm:px-8">
        <h2 id="cta-title" className="land-display text-[clamp(3.5rem,9vw,7.5rem)]">
          {t.title}
        </h2>
        <p className="mt-4 max-w-xl text-balance text-lg text-fg-muted sm:text-xl">{t.body}</p>
        <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
          <Link data-magnetic to="/signup" className={`${PRIMARY_CTA} h-14 w-full max-w-sm px-9 text-lg sm:w-auto`}>
            {t.primary}
            <SmoothIcon icon={ArrowRight} className="land-cta-arrow size-5 rtl:-scale-x-100" />
          </Link>
          <Link to="/login" className={`${GHOST_CTA} h-14 w-full max-w-sm px-8 text-lg sm:w-auto`}>
            {t.secondary}
          </Link>
        </div>
      </Reveal>
      <div ref={ref} className="final-cta-stage" data-testid="final-cta-board" data-ply={ply}>
        <PerspectiveBoard pieces={frame.pieces} lastMove={frame.move} />
      </div>
    </section>
  )
}
