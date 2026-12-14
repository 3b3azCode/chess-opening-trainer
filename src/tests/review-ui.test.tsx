import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ClassificationTable, TABLE_GRID } from '@/components/review/ClassificationTable'
import { EvalGraph } from '@/components/review/EvalGraph'
import { createExplorationStore } from '@/features/training/exploration'
import { REVIEW_CATEGORIES } from '@/review/review.types'
import type { CategoryCounts, PlayerSummary, ReviewSummary } from '@/review/review.types'
import { createBranchingService, createChessStore } from '@/stores/chess.store'

const counts = (over: Partial<Record<(typeof REVIEW_CATEGORIES)[number], number>>): CategoryCounts =>
  Object.fromEntries(REVIEW_CATEGORIES.map((c) => [c, over[c] ?? 0])) as CategoryCounts
const player = (over: Partial<Record<(typeof REVIEW_CATEGORIES)[number], number>>, accuracy: number | null): PlayerSummary => ({
  counts: counts(over),
  unclassified: 0,
  accuracy,
  accuracyMoves: 10,
})
const summary = (bookSupported = true): ReviewSummary => ({
  w: player({ best: 4, blunder: 2 }, 88.4),
  b: player({ best: 6, mistake: 1 }, null),
  supported: Object.fromEntries(REVIEW_CATEGORIES.map((c) => [c, c === 'book' ? bookSupported : true])) as ReviewSummary['supported'],
})

describe('ClassificationTable', () => {
  const props = {
    reviewed: { color: 'w' as const, player: { username: 'alice', rating: 1500 } },
    opponent: { color: 'b' as const, player: { username: 'bob', rating: 1400 } },
    selection: null,
    onSelect: () => undefined,
  }

  it('keeps the required order with ONE shared icon per row and leaves out categories nobody played', () => {
    render(<ClassificationTable summary={summary()} {...props} />)
    const rows = screen.getAllByRole('row').filter((row) => row.dataset.testid?.startsWith('row-'))
    expect(rows.map((row) => row.dataset.testid)).toEqual(REVIEW_CATEGORIES.filter((c) => ['best', 'mistake', 'blunder'].includes(c)).map((c) => `row-${c}`))
    for (const row of rows) {
      expect(row.querySelectorAll('[data-testid="row-icon"]')).toHaveLength(1)
      expect(row.className).toContain(TABLE_GRID)
    }
  })

  it('puts the headers, accuracy and counts in the same grid columns (2 and 4)', () => {
    render(<ClassificationTable summary={summary()} {...props} />)
    expect(screen.getByTestId('header-reviewed')).toHaveStyle({ gridColumn: '2' })
    expect(screen.getByTestId('header-opponent')).toHaveStyle({ gridColumn: '4' })
    expect(screen.getByTestId('accuracy-reviewed').closest('[role="cell"]')).toHaveStyle({ gridColumn: '2' })
    expect(screen.getByTestId('accuracy-opponent').closest('[role="cell"]')).toHaveStyle({ gridColumn: '4' })
    expect(screen.getByTestId('count-w-best')).toBeInTheDocument()
    expect(screen.getByTestId('count-w-best').closest('[role="cell"]')).toHaveStyle({ gridColumn: '2' })
    expect(screen.getByTestId('count-b-best').closest('[role="cell"]')).toHaveStyle({ gridColumn: '4' })
  })

  it('nonzero counts are buttons, zero counts are disabled text, unsupported categories are not zero', () => {
    const onSelect = vi.fn()
    render(<ClassificationTable summary={summary(false)} {...props} onSelect={onSelect} />)
    fireEvent.click(screen.getByTestId('count-w-blunder'))
    expect(onSelect).toHaveBeenCalledWith('w', 'blunder')
    expect(screen.getByTestId('count-b-blunder')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByTestId('count-b-blunder')).toHaveTextContent('0')
    expect(screen.getByTestId('count-w-book')).toHaveAttribute('data-supported', 'false')
    expect(screen.getByTestId('count-w-book')).not.toHaveTextContent('0')
    expect(screen.getByTestId('accuracy-opponent')).toHaveTextContent('n/a')
    expect(screen.getByTestId('accuracy-reviewed')).toHaveTextContent('88.4')
  })
})

describe('EvalGraph', () => {
  it('uses only the given evaluations and navigates on keyboard', () => {
    const onSelect = vi.fn()
    const evals = [{ kind: 'cp', cp: 0 }, { kind: 'cp', cp: 50 }, null, { kind: 'cp', cp: -200 }] as const
    render(<EvalGraph evals={evals} moves={[]} currentPly={1} onSelect={onSelect} />)
    const slider = screen.getByRole('slider')
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(onSelect).toHaveBeenCalledWith(2)
    fireEvent.keyDown(slider, { key: 'ArrowLeft' })
    expect(onSelect).toHaveBeenCalledWith(0)
  })
})

describe('exploration board', () => {
  it('is seeded from the session position and never changes the source store', () => {
    const source = createChessStore(createBranchingService())
    source.getState().loadPgn('1. e4 e5 2. Nf3 Nc6 *')
    source.getState().goTo(2)
    const before = source.getState().exportPgn('main-line')
    const cursorBefore = source.getState().snapshot.cursor

    const exploration = createExplorationStore(source)
    expect(exploration.getState().snapshot.cursor).toBe(2)
    expect(exploration.getState().snapshot.moves.map((m) => m.san).slice(0, 2)).toEqual(['e4', 'e5'])
    // A variation from the position the session stopped at.
    expect(exploration.getState().tryMove('g1', 'f3')).toBe('moved')
    exploration.getState().goTo(2)
    expect(exploration.getState().tryMove('b1', 'c3')).toBe('moved')
    expect(exploration.getState().snapshot.hasVariations).toBe(true)

    expect(source.getState().exportPgn('main-line')).toBe(before)
    expect(source.getState().snapshot.cursor).toBe(cursorBefore)
  })

  it('works from an empty session (start position)', () => {
    const source = createChessStore(createBranchingService())
    const exploration = createExplorationStore(source)
    expect(exploration.getState().snapshot.moves).toHaveLength(0)
  })
})
