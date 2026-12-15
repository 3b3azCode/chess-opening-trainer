/** Public landing page for signed-out visitors. Sections are added in batches (L4: how it works, final CTA, footer). */
import { useEffect, useRef, useState } from 'react'
import { ChessBackdrop } from '@/components/layout/ChessBackdrop'
import { useLocation } from 'react-router-dom'
import { useDocumentLocale, useI18n } from '@/i18n'
import { LandingHero } from './LandingHero'
import { LandingFooter } from './LandingFooter'
import { LandingNav } from './LandingNav'
import { FinalCtaSection } from './sections/FinalCtaSection'
import { HowItWorksSection } from './sections/HowItWorksSection'
import { FeaturesSection } from './sections/FeaturesSection'
import { SECTION_IDS, scrollToSection } from './scroll'
import { useLandingMeta } from './useLandingMeta'
import { usePointerLight } from './usePointerLight'

export function LandingPage() {
  const { m } = useI18n()
  useDocumentLocale()
  useLandingMeta()
  const scrollRef = useRef<HTMLDivElement>(null)
  usePointerLight(scrollRef)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const element = scrollRef.current
    if (element === null) return
    const onScroll = (): void => setScrolled(element.scrollTop > 12)
    onScroll()
    element.addEventListener('scroll', onScroll, { passive: true })
    return () => element.removeEventListener('scroll', onScroll)
  }, [])

  // "/#features" opened from another page or a shared link.
  const { hash } = useLocation()
  useEffect(() => {
    const id = hash.slice(1)
    if (Object.values<string>(SECTION_IDS).includes(id)) scrollToSection(id)
  }, [hash])

  return (
    <div ref={scrollRef} className="landing relative h-full overflow-x-hidden overflow-y-auto bg-app" data-testid="landing">
      {/* Floating 3D pieces and light pools, fixed behind every section. */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <ChessBackdrop />
        <div className="land-light land-light-page" />
      </div>
      <a href="#main" className="sr-only z-50 rounded-full bg-secondary px-4 py-2 font-semibold text-on-secondary focus:not-sr-only focus:fixed focus:top-3 focus:start-3">
        {m.landing.nav.skip}
      </a>
      <div className="relative z-10">
        <LandingNav scrolled={scrolled} />
        <main id="main" tabIndex={-1} className="outline-none">
          <LandingHero />
          <FeaturesSection />
          <HowItWorksSection />
          <FinalCtaSection />
        </main>
        <LandingFooter />
      </div>
    </div>
  )
}
