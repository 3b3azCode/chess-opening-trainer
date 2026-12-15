/** Landing footer: section and account links, the language/theme controls and real credits. */
import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '@/components/ui/Logo'
import { useI18n } from '@/i18n'
import { PublicControls } from './PublicControls'
import { SECTION_IDS, scrollToSection } from './scroll'

/** GPLv3: visitors of a published site must be able to get its source code. */
const SOURCE_CODE_URL = 'https://github.com/3b3azCode/chess-opening-trainer'

const LINK = 'inline-flex min-h-8 items-center rounded pointer-coarse:min-h-11 text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-secondary'

export function LandingFooter() {
  const { m } = useI18n()
  const t = m.landing.footer
  const nav = m.landing.nav
  const onSection = (event: MouseEvent<HTMLAnchorElement>, id: string): void => {
    event.preventDefault()
    scrollToSection(id)
  }

  return (
    <footer className="relative border-t border-line/70 bg-sidebar/35 backdrop-blur-xl">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1.6fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-secondary" aria-label={nav.home}>
            <Logo size={30} />
            <span className="font-bold tracking-tight">{m.app.name}</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm text-fg-muted">{t.tagline}</p>
          <div className="mt-5 -ms-2">
            <PublicControls />
          </div>
        </div>
        <nav aria-label={t.product}>
          <h2 className="text-xs font-bold tracking-wider text-fg-subtle uppercase">{t.product}</h2>
          <ul className="mt-4 flex flex-col gap-0.5 text-sm">
            <li>
              <a href={`#${SECTION_IDS.features}`} onClick={(e) => onSection(e, SECTION_IDS.features)} className={LINK}>
                {nav.features}
              </a>
            </li>
            <li>
              <a href={`#${SECTION_IDS.howItWorks}`} onClick={(e) => onSection(e, SECTION_IDS.howItWorks)} className={LINK}>
                {nav.howItWorks}
              </a>
            </li>
            <li>
              <Link to="/analysis" className={LINK}>
                {nav.analysis}
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label={t.account}>
          <h2 className="text-xs font-bold tracking-wider text-fg-subtle uppercase">{t.account}</h2>
          <ul className="mt-4 flex flex-col gap-0.5 text-sm">
            <li>
              <Link to="/login" className={LINK}>
                {nav.signIn}
              </Link>
            </li>
            <li>
              <Link to="/signup" className={LINK}>
                {t.createAccount}
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2 className="text-xs font-bold tracking-wider text-fg-subtle uppercase">{t.credits}</h2>
          <ul className="mt-4 flex flex-col gap-2 text-sm text-fg-muted">
            <li>{t.engine}</li>
            <li>{t.openings}</li>
            <li>{t.pieces}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-5 text-xs text-fg-subtle sm:px-8">
          <p>{t.rights(new Date().getFullYear())}</p>
          <a href={SOURCE_CODE_URL} target="_blank" rel="noreferrer" className={LINK}>
            {t.sourceCode}
          </a>
        </div>
      </div>
    </footer>
  )
}
