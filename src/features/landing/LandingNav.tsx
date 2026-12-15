/**
 * Landing-page top bar: transparent over the hero, a blurred glass bar once the page scrolls.
 * Desktop shows section links, preferences and the account actions; below `lg` they move into
 * a menu panel. Section links scroll smoothly on the landing page; on the public analysis pages they
 * lead back to it, and signing in returns to the page the visitor was on.
 */
import { Menu, X } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect, useId, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Logo } from '@/components/ui/Logo'
import { useI18n } from '@/i18n'
import { isPublicAppPath } from '@/app/routing/redirects'
import { PRIMARY_CTA } from './landing.styles'
import { PublicControls } from './PublicControls'
import { SECTION_IDS, scrollToSection } from './scroll'

export function LandingNav({ scrolled }: { scrolled: boolean }) {
  const { m } = useI18n()
  const nav = m.landing.nav
  const { pathname } = useLocation()
  const onLanding = pathname === '/'
  const onAnalysis = isPublicAppPath(pathname)
  const next = onLanding ? '' : `?next=${encodeURIComponent(pathname)}`
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    panelRef.current?.querySelector<HTMLElement>('a, button')?.focus()
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const links = [
    { id: SECTION_IDS.features, label: nav.features },
    { id: SECTION_IDS.howItWorks, label: nav.howItWorks },
  ]
  const onSection = (event: MouseEvent<HTMLAnchorElement>, id: string): void => {
    setOpen(false)
    if (!onLanding) return
    event.preventDefault()
    scrollToSection(id)
  }
  const solid = scrolled || open

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300 ${
        solid ? 'border-b border-line/70 bg-app/72 backdrop-blur-xl backdrop-saturate-150' : 'border-b border-transparent'
      }`}
      data-scrolled={solid ? 'true' : 'false'}
    >
      <nav aria-label={nav.label} className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-8 lg:h-[72px]">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-secondary" aria-label={nav.home}>
          <Logo size={34} />
          <span className="text-[15px] font-bold tracking-tight">{m.app.name}</span>
        </Link>

        <ul className="ms-8 hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <li key={link.id}>
              <Link
                to={`/#${link.id}`}
                onClick={(event) => onSection(event, link.id)}
                className="land-navlink relative inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-secondary"
              >
                {link.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              to="/analysis"
              aria-current={onAnalysis ? 'page' : undefined}
              className="land-navlink relative inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-secondary aria-[current]:text-secondary"
            >
              {nav.analysis}
            </Link>
          </li>
        </ul>

        <div className="ms-auto hidden items-center gap-1 lg:flex">
          <PublicControls />
          <span className="mx-2 h-6 w-px bg-line" aria-hidden="true" />
          <Link to={`/login${next}`} className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-fg transition-colors hover:bg-fg/8 focus-visible:outline-2 focus-visible:outline-secondary">
            {nav.signIn}
          </Link>
          <Link to={`/signup${next}`} className={`${PRIMARY_CTA} h-10 px-5 text-sm`}>
            {nav.getStarted}
          </Link>
        </div>

        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? nav.closeMenu : nav.openMenu}
          className="ms-auto inline-grid size-11 place-items-center rounded-full text-fg transition-colors hover:bg-fg/8 focus-visible:outline-2 focus-visible:outline-secondary lg:hidden"
        >
          {open ? <SmoothIcon icon={X} className="size-5" /> : <SmoothIcon icon={Menu} className="size-5" />}
        </button>
      </nav>

      <div
        ref={panelRef}
        id={panelId}
        hidden={!open}
        className="land-menu border-t border-line/70 px-4 pt-3 pb-6 sm:px-8 lg:hidden"
      >
        <ul className="flex flex-col">
          {links.map((link) => (
            <li key={link.id}>
              <Link
                to={`/#${link.id}`}
                onClick={(event) => onSection(event, link.id)}
                className="flex h-12 items-center border-b border-line/60 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-secondary"
              >
                {link.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              to="/analysis"
              aria-current={onAnalysis ? 'page' : undefined}
              onClick={() => setOpen(false)}
              className="flex h-12 items-center border-b border-line/60 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-secondary aria-[current]:text-secondary"
            >
              {nav.analysis}
            </Link>
          </li>
        </ul>
        <PublicControls className="mt-4 -ms-3" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link to={`/login${next}`} className="inline-flex h-12 items-center justify-center rounded-full border border-line font-semibold transition-colors hover:bg-fg/8">
            {nav.signIn}
          </Link>
          <Link to={`/signup${next}`} className={`${PRIMARY_CTA} h-12 px-5`}>
            {nav.getStarted}
          </Link>
        </div>
      </div>
    </header>
  )
}
