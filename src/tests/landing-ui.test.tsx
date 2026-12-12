/** Landing page L2: navigation bar and hero. */
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LandingPage } from '@/features/landing/LandingPage'
import { scrollToSection } from '@/features/landing/scroll'
import { useLocaleStore } from '@/i18n'
import { ar } from '@/i18n/messages.ar'
import { en } from '@/i18n/messages.en'

const l = en.landing

function renderLanding() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  )
}

const coach = () => screen.getByText(l.hero.demo.notes[0]!).closest('.land-card-swap') as HTMLElement

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

beforeEach(() => {
  useLocaleStore.setState({ locale: 'en' })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  useLocaleStore.setState({ locale: 'en' })
})

describe('landing navigation', () => {
  it('links to the sections, sign in and sign up', () => {
    renderLanding()
    const nav = screen.getByRole('navigation', { name: l.nav.label })
    expect(within(nav).getAllByRole('link', { name: l.nav.features })[0]).toHaveAttribute('href', '/#features')
    expect(within(nav).getAllByRole('link', { name: l.nav.howItWorks })[0]).toHaveAttribute('href', '/#how-it-works')
    expect(within(nav).getByRole('link', { name: l.nav.signIn })).toHaveAttribute('href', '/login')
    expect(within(nav).getByRole('link', { name: l.nav.getStarted })).toHaveAttribute('href', '/signup')
    expect(within(nav).getByRole('button', { name: `${l.controls.language}: ${l.controls.otherLanguage}` })).toBeInTheDocument()
  })

  it('turns into a glass bar once the page scrolls', () => {
    renderLanding()
    const header = screen.getByRole('banner')
    expect(header).toHaveAttribute('data-scrolled', 'false')
    const page = screen.getByTestId('landing')
    page.scrollTop = 200
    fireEvent.scroll(page)
    expect(header).toHaveAttribute('data-scrolled', 'true')
  })

  it('opens and closes the mobile menu with the keyboard, returning focus', () => {
    renderLanding()
    const toggle = screen.getByRole('button', { name: l.nav.openMenu })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const panel = document.getElementById(toggle.getAttribute('aria-controls')!)!
    expect(panel).toBeVisible()
    expect(within(panel).getByRole('link', { name: l.nav.getStarted })).toHaveAttribute('href', '/signup')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(panel).not.toBeVisible()
    expect(toggle).toHaveFocus()
  })

  it('scrolls smoothly to a section and moves focus there', () => {
    const section = document.createElement('section')
    section.id = 'features'
    section.tabIndex = -1
    section.scrollIntoView = vi.fn()
    document.body.append(section)
    scrollToSection('features')
    expect(section.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
    expect(section).toHaveFocus()
    mockReducedMotion(true)
    scrollToSection('features')
    expect(section.scrollIntoView).toHaveBeenLastCalledWith({ behavior: 'auto', block: 'start' })
    section.remove()
    expect(() => scrollToSection('missing')).not.toThrow()
  })
})

describe('hero', () => {
  it('states the promise with both calls to action', () => {
    renderLanding()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`${l.hero.titleTop}${l.hero.titleBottom}`)
    expect(screen.getAllByRole('link', { name: l.hero.primary }).some((link) => link.getAttribute('href') === '/signup')).toBe(true)
    expect(screen.getByRole('link', { name: l.hero.secondary })).toHaveAttribute('href', '#features')
  })

  it('plays the demo line on a timer with a coach note for each move', () => {
    vi.useFakeTimers()
    renderLanding()
    const board = screen.getByRole('img', { name: l.hero.demo.boardLabel })
    expect(board).toHaveAttribute('dir', 'ltr')
    expect(coach()).toHaveTextContent(l.hero.demo.start)
    act(() => vi.advanceTimersByTime(2300))
    expect(screen.getByText('1. e4')).toBeInTheDocument()
    expect(screen.getByText(l.hero.demo.notes[1]!)).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(2300 * 4))
    expect(screen.getByText('3. Bc4')).toBeInTheDocument()
  })

  it('shows one still, meaningful frame for reduced motion', () => {
    vi.useFakeTimers()
    mockReducedMotion(true)
    renderLanding()
    expect(screen.getByText('3… Bc5')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByText('3… Bc5')).toBeInTheDocument()
  })

  it('speaks Arabic while the board and notation stay left to right', () => {
    useLocaleStore.setState({ locale: 'ar' })
    renderLanding()
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(ar.landing.hero.titleTop)
    expect(screen.getByRole('img', { name: ar.landing.hero.demo.boardLabel })).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText(ar.landing.hero.demo.start)).toBeInTheDocument()
  })
})
