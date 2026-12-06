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
    renderAt('/openings')
    expect(screen.getByRole('heading', { name: 'Openings' })).toBeInTheDocument()
  })

  it('redirects unknown routes to home', () => {
    renderAt('/does-not-exist')
    expect(screen.getByRole('heading', { name: 'Chess Opening Trainer' })).toBeInTheDocument()
  })
})