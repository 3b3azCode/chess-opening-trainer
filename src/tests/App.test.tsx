import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeAll, describe, expect, it } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App shell', () => {
  it('renders the home page and sidebar navigation', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { name: 'Chess Opening Trainer' })).toBeInTheDocument()
    expect(within(screen.getByRole('complementary', { name: 'Primary' })).getByRole('link', { name: 'Openings' })).toBeInTheDocument()
  })

  it('renders the Learn setup on the learn route', () => {
    renderAt('/learn')
    expect(screen.getByRole('heading', { name: 'Train' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start session' })).toBeEnabled()
  })

  it('renders the practice setup on the practice route', () => {
    renderAt('/practice')
    expect(screen.getByRole('heading', { level: 1, name: 'Practice' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Practice with hints' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Practice' }))
    expect(screen.getByText(/memory test without hints/)).toBeInTheDocument()
    // With more than one registered opening, the setup offers the choice.
    const opening = screen.getByRole('combobox', { name: 'Opening' })
    expect(within(opening).getAllByRole('option').map((option) => option.getAttribute('value'))).toEqual(['italian-game', 'caro-kann', 'sicilian-najdorf'])
  })

  it('renders the settings page on the settings route', () => {
    renderAt('/settings')
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
  })

  it('renders the progress dashboard on the progress route', () => {
    renderAt('/progress')
    expect(screen.getByRole('heading', { name: 'My Progress' })).toBeInTheDocument()
  })

  it('renders the opening library on the openings route', () => {
    renderAt('/openings')
    expect(screen.getByRole('heading', { name: 'Opening Library' })).toBeInTheDocument()
  })

  it('renders the free movement board on the free analysis route', () => {
    renderAt('/analysis/free')
    expect(screen.getByRole('heading', { name: 'Analysis Board' })).toBeInTheDocument()
    expect(screen.getByText(/Free play · not graded/)).toBeInTheDocument()
    expect(screen.getByTestId('chess-board')).toBeInTheDocument()
  })

  it('shows the flying pieces on Home only', () => {
    const home = renderAt('/')
    expect(screen.getByTestId('chess-backdrop')).toBeInTheDocument()
    home.unmount()
    for (const path of ['/openings', '/learn', '/practice', '/play', '/analysis', '/analysis/free', '/progress', '/settings']) {
      const view = renderAt(path)
      expect(screen.queryByTestId('chess-backdrop')).toBeNull()
      view.unmount()
    }
  })

  it('redirects unknown routes to home', () => {
    renderAt('/does-not-exist')
    expect(screen.getByRole('heading', { name: 'Chess Opening Trainer' })).toBeInTheDocument()
  })
})