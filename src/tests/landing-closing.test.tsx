/** Landing page L4: how it works, final call to action, footer and page metadata. */
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LandingPage } from '@/features/landing/LandingPage'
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

function addMeta(attr: 'name' | 'property', key: string): HTMLMetaElement {
  const meta = document.createElement('meta')
  meta.setAttribute(attr, key)
  meta.content = 'original'
  document.head.append(meta)
  return meta
}

beforeEach(() => {
  useLocaleStore.setState({ locale: 'en' })
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  useLocaleStore.setState({ locale: 'en' })
  document.head.querySelectorAll('meta').forEach((meta) => meta.remove())
})

describe('How it works', () => {
  it('is the nav target and lists the four steps in order', () => {
    renderLanding()
    const section = document.getElementById('how-it-works')!
    expect(section).toHaveAttribute('tabindex', '-1')
    const steps = within(section).getAllByRole('listitem')
    expect(steps.map((step) => within(step).getByRole('heading').textContent)).toEqual(l.howItWorks.steps.map((s) => s.title))
  })

  it('the nav link scrolls to it and moves focus there', () => {
    renderLanding()
    const banner = screen.getByRole('banner')
    fireEvent.click(within(banner).getAllByRole('link', { name: l.nav.howItWorks })[0]!)
    expect(document.activeElement).toBe(document.getElementById('how-it-works'))
  })
})

describe('final call to action and footer', () => {
  it('links to sign up and sign in', () => {
    renderLanding()
    const cta = screen.getByRole('heading', { level: 2, name: l.finalCta.title }).closest('section')!
    expect(within(cta).getByRole('link', { name: l.finalCta.primary })).toHaveAttribute('href', '/signup')
    expect(within(cta).getByRole('link', { name: l.finalCta.secondary })).toHaveAttribute('href', '/login')
  })

  it('plays the Italian Game once on the closing board and stops', () => {
    vi.useFakeTimers()
    try {
      renderLanding()
      const stage = screen.getByTestId('final-cta-board')
      expect(stage).toHaveAttribute('data-ply', '0')
      for (let i = 0; i < 12; i++) act(() => vi.advanceTimersByTime(1100))
      expect(stage).toHaveAttribute('data-ply', '5')
      expect(stage.querySelectorAll('.persp-piece')).toHaveLength(32)
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows the finished position at once with reduced motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    try {
      renderLanding()
      expect(screen.getByTestId('final-cta-board')).toHaveAttribute('data-ply', '5')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('has product and account navigation plus real credits', () => {
    renderLanding()
    const footer = screen.getByRole('contentinfo')
    expect(within(within(footer).getByRole('navigation', { name: l.footer.account })).getByRole('link', { name: l.footer.createAccount })).toHaveAttribute('href', '/signup')
    fireEvent.click(within(within(footer).getByRole('navigation', { name: l.footer.product })).getByRole('link', { name: l.nav.features }))
    expect(document.activeElement).toBe(document.getElementById('features'))
    expect(within(footer).getByText(l.footer.engine)).toBeInTheDocument()
    expect(within(footer).getByRole('link', { name: l.footer.sourceCode })).toHaveAttribute('href', expect.stringContaining('github.com/'))
    expect(within(footer).getByText(l.footer.rights(new Date().getFullYear()))).toBeInTheDocument()
  })
})

describe('pointer light', () => {
  it('follows the mouse over every section, not only the hero', () => {
    renderLanding()
    const layers = document.querySelectorAll<HTMLElement>('.land-light')
    expect(layers).toHaveLength(2)
    const move = new MouseEvent('pointermove', { bubbles: true, clientX: 320, clientY: 240 })
    Object.defineProperty(move, 'pointerType', { value: 'mouse' })
    fireEvent(document.getElementById('how-it-works')!, move)
    for (const layer of layers) {
      expect(layer.style.getPropertyValue('--light-x')).toBe('320px')
      expect(layer.style.getPropertyValue('--light-y')).toBe('240px')
    }
  })

  it('tilts the hero board without restyling the whole hero', () => {
    renderLanding()
    const hero = document.querySelector<HTMLElement>('.land-hero')!
    const move = new MouseEvent('pointermove', { bubbles: true, clientX: 0, clientY: 0 })
    Object.defineProperty(move, 'pointerType', { value: 'mouse' })
    fireEvent(hero, move)
    expect(hero.getAttribute('style')).toBeNull()
    expect(hero.querySelector<HTMLElement>('.land-stage-inner')!.style.getPropertyValue('--tilt-x')).toBe('3.00deg')
  })
})

describe('page metadata', () => {
  it('sets the localised title and description, then restores them', () => {
    const description = addMeta('name', 'description')
    const ogTitle = addMeta('property', 'og:title')
    const view = renderLanding()
    expect(document.title).toBe(l.meta.title)
    expect(description.content).toBe(l.meta.description)
    expect(ogTitle.content).toBe(l.meta.title)

    useLocaleStore.setState({ locale: 'ar' })
    view.rerender(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    )
    expect(document.title).toBe(ar.landing.meta.title)
    expect(description.content).toBe(ar.landing.meta.description)

    view.unmount()
    expect(document.title).toBe('Chess Opening Trainer')
    expect(description.content).toBe('original')
    expect(ogTitle.content).toBe('original')
  })

  it('Arabic copy has the same shape for the new sections', () => {
    expect(ar.landing.howItWorks.steps).toHaveLength(l.howItWorks.steps.length)
    expect(ar.landing.footer.rights(2026)).toContain('2026')
  })
})
