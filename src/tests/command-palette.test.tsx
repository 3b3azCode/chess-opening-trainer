import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeAll, describe, expect, it } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import { themeStore } from '@/stores/theme.store'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

function openPalette() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
  return screen.getByRole('dialog', { name: 'Command palette' })
}

describe('Command palette', () => {
  it('opens with Ctrl+K, filters pages and closes on Escape', () => {
    openPalette()
    const input = screen.getByRole('textbox', { name: /Go to a page/ })
    fireEvent.change(input, { target: { value: 'prog' } })
    expect(screen.getByRole('option', { name: 'My Progress' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Learn' })).toBeNull()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Command palette' })).toBeNull()
  })

  it('navigates to the highlighted page on Enter', () => {
    openPalette()
    const input = screen.getByRole('textbox', { name: /Go to a page/ })
    fireEvent.change(input, { target: { value: 'learn' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('heading', { name: 'Learn' })).toBeInTheDocument()
  })

  it('runs the theme action', () => {
    const before = themeStore.getState().theme
    openPalette()
    fireEvent.click(screen.getByRole('option', { name: 'Switch theme' }))
    expect(themeStore.getState().theme).not.toBe(before)
    themeStore.getState().setTheme(before)
  })
})
