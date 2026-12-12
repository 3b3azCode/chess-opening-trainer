import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { MobileNav } from '@/components/layout/MobileNav'
import { BoardNavBar } from '@/components/workspace/BoardNavBar'
import { createChessStore } from '@/stores/chess.store'
import { scrollIntoContainer } from '@/utils/scroll'

function renderNav(path = '/analysis') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <MobileNav />
      <Routes>
        <Route path="*" element={null} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('MobileNav', () => {
  it('shows the current section and keeps the closed menu out of the accessibility tree', () => {
    renderNav('/analysis')
    expect(screen.getByRole('banner')).toHaveTextContent('Analysis')
    const button = screen.getByRole('button', { name: 'Open menu' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('has the main sections in the tab bar and marks the current one', () => {
    renderNav('/analysis')
    const bar = within(screen.getByTestId('tab-bar'))
    expect(bar.getAllByRole('link').map((link) => link.textContent)).toEqual(['Home', 'Openings', 'Practice', 'Analysis'])
    expect(bar.getByRole('link', { name: 'Analysis' })).toHaveAttribute('aria-current', 'page')
  })

  it('opens the sheet with the other sections, focuses inside and closes on Escape', () => {
    renderNav('/settings')
    const button = screen.getByRole('button', { name: 'Open menu' })
    fireEvent.click(button)
    const dialog = within(screen.getByRole('dialog', { name: 'Menu' }))
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(dialog.getAllByRole('link').map((link) => link.textContent)).toEqual(['Learn', 'Play', 'My Progress', 'Settings'])
    expect(dialog.getByRole('link', { name: 'Settings' })).toHaveFocus()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
    fireEvent.click(button)
    fireEvent.click(dialog.getByRole('button', { name: 'Close menu' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes after navigating to another section', () => {
    renderNav('/')
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    fireEvent.click(screen.getByRole('link', { name: 'Learn' }))
    expect(screen.getByRole('button', { name: 'Open menu' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('banner')).toHaveTextContent('Learn')
  })
})

describe('tab bar while scrolling', () => {
  it('hides on the way down, returns on the way up, and ignores panels, jitter and overscroll', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <MobileNav />
        <main><div data-testid="inner" /></main>
      </MemoryRouter>,
    )
    const page = screen.getByRole('main')
    const inner = screen.getByTestId('inner')
    Object.defineProperty(page, 'scrollHeight', { value: 2000 })
    Object.defineProperty(page, 'clientHeight', { value: 800 })
    const scroll = (element: HTMLElement, top: number) => {
      element.scrollTop = top
      fireEvent.scroll(element)
    }
    const hidden = () => screen.getByTestId('tab-bar').dataset.hidden === 'true'
    scroll(inner, 400)
    expect(hidden()).toBe(false)
    scroll(page, 20)
    expect(hidden()).toBe(false)
    scroll(page, 200)
    expect(hidden()).toBe(true)
    scroll(page, 196)
    expect(hidden()).toBe(true)
    scroll(page, 180)
    expect(hidden()).toBe(false)
    scroll(page, 186)
    expect(hidden()).toBe(false)
    scroll(page, 1200)
    scroll(page, 1260)
    scroll(page, 1200)
    expect(hidden()).toBe(true)
    scroll(page, 0)
    expect(hidden()).toBe(false)
    scroll(page, 300)
    fireEvent.click(screen.getByRole('link', { name: 'Openings' }))
    expect(hidden()).toBe(false)
  })
})

describe('BoardNavBar', () => {
  it('drives the store and disables buttons at the ends of the timeline', () => {
    const store = createChessStore()
    store.getState().tryMove('e2', 'e4')
    store.getState().tryMove('e7', 'e5')
    render(<BoardNavBar store={store} />)
    const first = screen.getByRole('button', { name: 'First move' })
    const previous = screen.getByRole('button', { name: 'Previous move' })
    const next = screen.getByRole('button', { name: 'Next move' })
    expect(next).toBeDisabled()
    fireEvent.click(previous)
    expect(store.getState().snapshot.cursor).toBe(1)
    fireEvent.click(first)
    expect(store.getState().snapshot.cursor).toBe(0)
    expect(first).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    expect(store.getState().snapshot.cursor).toBe(2)
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Flip board' })))
    expect(store.getState().orientation).toBe('b')
  })
})

describe('scrollIntoContainer', () => {
  const box = (element: HTMLElement, top: number, height: number) => {
    element.getBoundingClientRect = () => ({ top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON: () => ({}) })
  }
  const container = (scrollTop: number) => {
    const element = document.createElement('div')
    Object.defineProperty(element, 'clientHeight', { value: 100 })
    Object.defineProperty(element, 'scrollHeight', { value: 1000 })
    element.scrollTop = scrollTop
    box(element, 50, 100)
    return element
  }

  it('scrolls only the container, down or up, just enough to show the child', () => {
    const list = container(0)
    const child = document.createElement('div')
    box(child, 200, 20) // 150px below the container top
    scrollIntoContainer(list, child)
    expect(list.scrollTop).toBe(150 + 20 + 4 - 100)

    const up = container(500)
    box(child, 30, 20) // 20px above the visible area
    scrollIntoContainer(up, child)
    expect(up.scrollTop).toBe(500 - 20 - 4)
  })

  it('leaves a visible child where it is', () => {
    const list = container(40)
    const child = document.createElement('div')
    box(child, 90, 20)
    scrollIntoContainer(list, child)
    expect(list.scrollTop).toBe(40)
  })
})
