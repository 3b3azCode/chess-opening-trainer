/**
 * Smoke tests only. Drag-and-drop and right-drag arrows rely on pointer events
 * and layout (dnd-kit, getBoundingClientRect) that jsdom does not provide, so
 * they are covered by the store tests plus the manual browser checklist, not here.
 */
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChessBoard } from '@/components/board/ChessBoard'
import { createChessStore } from '@/stores/chess.store'

describe('ChessBoard (smoke)', () => {
  it('renders the 32 starting pieces from the default (cburnett) piece theme', () => {
    render(<ChessBoard store={createChessStore()} />)
    const images = screen.getAllByRole('img')
    expect(images).toHaveLength(32)
    expect(images.every((img) => img.getAttribute('src')?.startsWith('/pieces/cburnett/'))).toBe(true)
    expect(screen.getAllByAltText('White pawn')).toHaveLength(8)
  })

  it('shows the promotion dialog while a promotion is pending, and closes it on cancel', () => {
    const store = createChessStore()
    store.getState().loadFen('1r6/P7/8/8/8/8/8/k6K w - - 0 1')
    render(<ChessBoard store={store} />)
    expect(screen.queryByRole('dialog')).toBeNull()

    act(() => {
      store.getState().tryMove('a7', 'a8')
    })
    expect(screen.getByRole('dialog', { name: 'Choose promotion piece' })).toBeInTheDocument()

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(store.getState().snapshot.moves).toHaveLength(0)
  })

  it('confirming in the dialog plays the promotion through the store', () => {
    const store = createChessStore()
    store.getState().loadFen('1r6/P7/8/8/8/8/8/k6K w - - 0 1')
    render(<ChessBoard store={store} />)
    act(() => {
      store.getState().tryMove('a7', 'b8')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Promote to queen' }))
    expect(store.getState().snapshot.moves[0]?.san).toBe('axb8=Q')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
