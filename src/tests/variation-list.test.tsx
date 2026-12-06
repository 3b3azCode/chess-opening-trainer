import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VariationMoveList } from '@/components/workspace/VariationMoveList'
import { createChessStore } from '@/stores/chess.store'

function setup(pgn: string) {
  const store = createChessStore()
  expect(store.getState().loadPgn(pgn)).toBe(true)
  render(<VariationMoveList store={store} />)
  return store
}

describe('VariationMoveList', () => {
  it('shows the main line and nested variations with correct numbering', () => {
    setup('1. e4 e5 2. Nf3 (2. Nc3 Nf6 (2... Nc6 3. f4) 3. f4) 2... Nc6 *')
    const blocks = screen.getAllByTestId('variation-block')
    expect(blocks).toHaveLength(2)
    expect(blocks[0]).toHaveTextContent('2.Nc3Nf62...Nc63.f43.f4')
    // Black's first move of a variation carries "2..." numbering.
    expect(blocks[1]).toHaveTextContent('2...Nc63.f4')
    expect(blocks[1]?.parentElement?.closest('[data-testid="variation-block"]')).toBe(blocks[0])
    expect(blocks[1]?.getAttribute('data-depth')).toBe('2')
    expect(screen.getByTestId('line-kind')).toHaveAttribute('data-kind', 'main')
  })

  it('numbers a Black-first custom start correctly', () => {
    setup('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 7"]\n\n7... Kd7 8. e4 *')
    expect(screen.getByText('7...')).toBeInTheDocument()
    expect(screen.getByText('8.')).toBeInTheDocument()
  })

  it('clicking a variation move activates that line and Return to Main Line goes back', () => {
    const store = setup('1. e4 e5 2. Nf3 (2. Nc3 Nf6) 2... Nc6 *')
    const block = screen.getByTestId('variation-block')
    fireEvent.click(within(block).getByRole('button', { name: /Nf6/ }))
    expect(store.getState().snapshot.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nc3', 'Nf6'])
    expect(screen.getByTestId('line-kind')).toHaveAttribute('data-kind', 'variation')
    fireEvent.click(screen.getByRole('button', { name: 'Return to Main Line' }))
    expect(store.getState().snapshot.lineKind).toBe('main')
    expect(store.getState().snapshot.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])
  })

  it('collapses a variation and asks before deleting it', () => {
    const store = setup('1. e4 e5 2. Nf3 (2. Nc3 Nf6) 2... Nc6 *')
    fireEvent.click(screen.getByRole('button', { name: 'Collapse variation' }))
    expect(screen.queryByRole('button', { name: /Nf6/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Expand variation' }))
    fireEvent.click(within(screen.getByTestId('variation-block')).getAllByRole('button', { name: /Nc3/ })[0] as HTMLElement)
    fireEvent.click(screen.getByRole('button', { name: 'Delete variation' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(store.getState().snapshot.hasVariations).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(store.getState().snapshot.hasVariations).toBe(false)
    expect(screen.queryByTestId('variation-block')).toBeNull()
  })
})
