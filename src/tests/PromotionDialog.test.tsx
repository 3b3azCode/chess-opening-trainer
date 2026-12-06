import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PromotionDialog } from '@/components/board/PromotionDialog'
import { getPieceTheme } from '@/themes'

function renderDialog(overrides: Partial<Parameters<typeof PromotionDialog>[0]> = {}) {
  const onSelect = vi.fn()
  const onCancel = vi.fn()
  render(
    <PromotionDialog
      to="a8"
      color="w"
      orientation="w"
      theme={getPieceTheme()}
      onSelect={onSelect}
      onCancel={onCancel}
      {...overrides}
    />,
  )
  return { onSelect, onCancel }
}

describe('PromotionDialog', () => {
  it('is an accessible dialog with four piece choices and a cancel button', () => {
    renderDialog()
    expect(screen.getByRole('dialog', { name: 'Choose promotion piece' })).toBeInTheDocument()
    for (const name of ['queen', 'rook', 'bishop', 'knight']) {
      expect(screen.getByRole('button', { name: `Promote to ${name}` })).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: 'Cancel promotion' })).toBeInTheDocument()
  })

  it('renders piece images of the promoting color from the piece theme', () => {
    const { container } = render(
      <PromotionDialog
        to="h1"
        color="b"
        orientation="w"
        theme={getPieceTheme()}
        onSelect={() => {}}
        onCancel={() => {}}
      />,
    )
    const sources = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))
    expect(sources).toEqual([
      '/pieces/cburnett/bQ.svg',
      '/pieces/cburnett/bN.svg',
      '/pieces/cburnett/bR.svg',
      '/pieces/cburnett/bB.svg',
    ])
  })

  it('focuses the queen first', () => {
    renderDialog()
    expect(screen.getByRole('button', { name: 'Promote to queen' })).toHaveFocus()
  })

  it('selects by click', () => {
    const { onSelect } = renderDialog()
    fireEvent.click(screen.getByRole('button', { name: 'Promote to knight' }))
    expect(onSelect).toHaveBeenCalledWith('n')
  })

  it('selects with Q / R / B / N keys', () => {
    const { onSelect } = renderDialog()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'r' })
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'B' })
    expect(onSelect.mock.calls).toEqual([['r'], ['b']])
  })

  it('moves focus with arrow keys and wraps around', () => {
    renderDialog()
    const dialog = screen.getByRole('dialog')
    fireEvent.keyDown(dialog, { key: 'ArrowDown' })
    expect(screen.getByRole('button', { name: 'Promote to knight' })).toHaveFocus()
    fireEvent.keyDown(dialog, { key: 'ArrowUp' })
    fireEvent.keyDown(dialog, { key: 'ArrowUp' })
    expect(screen.getByRole('button', { name: 'Cancel promotion' })).toHaveFocus()
  })

  it('traps Tab inside the dialog', () => {
    renderDialog()
    const dialog = screen.getByRole('dialog')
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('button', { name: 'Cancel promotion' })).toHaveFocus()
    fireEvent.keyDown(dialog, { key: 'Tab' })
    expect(screen.getByRole('button', { name: 'Promote to queen' })).toHaveFocus()
  })

  it('cancels with Escape, the cancel button, and a click outside', () => {
    const { onCancel } = renderDialog()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel promotion' }))
    const backdrop = screen.getByRole('dialog').previousElementSibling
    expect(backdrop).not.toBeNull()
    if (backdrop) fireEvent.click(backdrop)
    expect(onCancel).toHaveBeenCalledTimes(3)
  })

  it('places itself on the promotion file', () => {
    renderDialog({ to: 'c8' })
    expect(screen.getByRole('dialog')).toHaveStyle({ left: '25%' })
  })
})
