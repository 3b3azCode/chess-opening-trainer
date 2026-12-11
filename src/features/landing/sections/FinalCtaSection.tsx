/** Closing call to action: one large panel with the two account entry points. */
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { GHOST_CTA, PRIMARY_CTA } from '../landing.styles'
import { Reveal } from '../Reveal'

export function FinalCtaSection() {
  const { m } = useI18n()
  const t = m.landing.finalCta
  return (
    <section aria-labelledby="cta-title" className="relative overflow-x-clip">
      <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-8 lg:pb-32">
        <Reveal>
          <div className="land-cta-panel relative overflow-hidden rounded-[36px] border border-accent/25 px-6 py-16 text-center sm:px-12 lg:py-24">
            <div className="land-cta-board pointer-events-none absolute inset-0" aria-hidden="true" />
            <div className="relative mx-auto max-w-3xl">
              <h2 id="cta-title" className="land-display text-[clamp(2.2rem,5.4vw,4.6rem)]">
                {t.title}
              </h2>
              <p className="mx-auto mt-6 max-w-xl text-lg text-fg-muted sm:text-xl">{t.body}</p>
              <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link to="/signup" className={`${PRIMARY_CTA} h-13 w-full px-8 text-base sm:w-auto`}>
                  {t.primary}
                  <ArrowRight className="size-5 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
                <Link to="/login" className={`${GHOST_CTA} h-13 w-full px-8 text-base sm:w-auto`}>
                  {t.secondary}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
