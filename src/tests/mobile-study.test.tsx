import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useRef } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OpeningExplorerPage } from '@/app/pages/OpeningExplorerPage'
import { useSwipeNavigation } from '@/hooks/useSwipeNavigation'
import { useLocaleStore } from '@/i18n/locale.store'
import { mockBelowLg, touchSwipe } from './mobileMedia'

function SwipeArea({ onPrevious, onNext, enabled = true }: { onPrevious: () => void; onNext: () => void; enabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useSwipeNavigation(ref, { onPrevious, onNext }, enabled)
  return (
    <div ref={ref} data-testid="area">
      <p data-testid="text">text</p>
      <div data-swipe-ignore data-testid="board">board</div>
      <input aria-label="field" />
    </div>
  )
}

describe('useSwipeNavigation', () => {
  it('left = next, right = previous; ignores short, slow, vertical, mouse, board and field gestures', () => {
    const onPrevious = vi.fn()
    const onNext = vi.fn()
    render(<SwipeArea onPrevious={onPrevious} onNext={onNext} />)
    const text = screen.getByTestId('text')
    touchSwipe(text, -120)
    expect(onNext).toHaveBeenCalledTimes(1)
    touchSwipe(text, 120)
    expect(onPrevious).toHaveBeenCalledTimes(1)

    touchSwipe(text, -30) // too short
    touchSwipe(text, -120, 0, 1500) // too slow
    touchSwipe(text, -80, 90) // mostly vertical (a scroll)
    touchSwipe(screen.getByTestId('board'), -150) // on the board
    touchSwipe(screen.getByLabelText('field'), -150) // on a form field
    const mouse = { pointerType: 'mouse', isPrimary: true, pointerId: 1, bubbles: true }
    text.dispatchEvent(new PointerEvent('pointerdown', { ...mouse, clientX: 200, clientY: 0 }))
    text.dispatchEvent(new PointerEvent('pointerup', { ...mouse, clientX: 40, clientY: 0 }))
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(onPrevious).toHaveBeenCalledTimes(1)
  })

  it('does nothing while disabled', () => {
    const onNext = vi.fn()
    render(<SwipeArea onPrevious={() => undefined} onNext={onNext} enabled={false} />)
    touchSwipe(screen.getByTestId('text'), -120)
    expect(onNext).not.toHaveBeenCalled()
  })
})

describe('Mobile Opening Explorer (below lg)', () => {
  let restore: () => void
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'en' })
    restore = mockBelowLg()
  })
  afterEach(() => restore())

  const renderExplorer = () =>
    render(
      <MemoryRouter initialEntries={['/openings/italian-game/explore']}>
        <Routes>
          <Route path="/openings/:openingId/explore" element={<OpeningExplorerPage />} />
        </Routes>
      </MemoryRouter>,
    )

  it('is board-first: one navigation bar under the board, progress, next move; details collapsed', () => {
    renderExplorer()
    const compact = screen.getByTestId('explorer-compact')
    const controls = screen.getByTestId('mobile-controls')
    // Exactly one set of navigation buttons (the sticky bar), none inside the panel.
    expect(screen.getAllByRole('button', { name: 'Next move' })).toHaveLength(1)
    expect(within(controls).getByRole('button', { name: 'Next move' })).toBeInTheDocument()
    expect(within(compact).queryByRole('group', { name: 'Line navigation' })).toBeNull()

    expect(screen.getByTestId('study-progress')).toHaveTextContent('Move 0 of 5')
    expect(screen.getByTestId('next-move')).toHaveTextContent('1.e4')

    // History and theory are collapsed by default; the variation is picked from the selector at the top.
    for (const name of ['Theory & details', 'Move list']) {
      expect(within(compact).getByRole('button', { name: new RegExp(name) })).toHaveAttribute('aria-expanded', 'false')
    }
    expect(within(compact).getByTestId('variation-select')).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(within(compact).getByTestId('variation-select'))
    expect(within(compact).getByTestId('variation-select')).toHaveAttribute('aria-expanded', 'true')
  })

  it('navigates with the bar, the next-move card and swipes outside the board', () => {
    renderExplorer()
    fireEvent.click(screen.getByRole('button', { name: 'Next move' }))
    expect(screen.getByTestId('study-progress')).toHaveTextContent('Move 1 of 5')
    expect(screen.getByRole('progressbar', { name: 'Line progress' })).toHaveAttribute('aria-valuenow', '1')

    fireEvent.click(screen.getByTestId('next-move'))
    expect(screen.getByTestId('study-progress')).toHaveTextContent('Move 2 of 5')

    act(() => touchSwipe(screen.getByTestId('explorer-compact'), -120))
    expect(screen.getByTestId('study-progress')).toHaveTextContent('Move 3 of 5')
    act(() => touchSwipe(screen.getByTestId('explorer-compact'), 120))
    expect(screen.getByTestId('study-progress')).toHaveTextContent('Move 2 of 5')

    // The board itself never turns a drag into navigation.
    const board = document.querySelector('[data-swipe-ignore]')!
    act(() => touchSwipe(board, -150))
    expect(screen.getByTestId('study-progress')).toHaveTextContent('Move 2 of 5')
  })
})
