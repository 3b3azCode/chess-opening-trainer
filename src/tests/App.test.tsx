import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { App } from '@/app/App'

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
    expect(screen.getByRole('link', { name: 'Openings' })).toBeInTheDocument()
  })

  it('renders a section page for a known route', () => {
    renderAt('/learn')
    expect(screen.getByRole('heading', { name: 'Learn' })).toBeInTheDocument()
  })

  it('renders the opening library on the openings route', () => {
    renderAt('/openings')
    expect(screen.getByRole('heading', { name: 'Opening Library' })).toBeInTheDocument()
  })

  it('renders the free movement board preview on the practice route', () => {
    renderAt('/practice')
    expect(screen.getByRole('heading', { name: 'Chess Workspace' })).toBeInTheDocument()
    expect(screen.getByText('Free Movement')).toBeInTheDocument()
    expect(screen.getByText(/Free movement board: moves are not graded/)).toBeInTheDocument()
    expect(screen.getByTestId('chess-board')).toBeInTheDocument()
  })

  it('redirects unknown routes to home', () => {
    renderAt('/does-not-exist')
    expect(screen.getByRole('heading', { name: 'Chess Opening Trainer' })).toBeInTheDocument()
  })
})