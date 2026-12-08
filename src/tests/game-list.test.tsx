import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { GameRowCard } from '@/components/review/GameRowCard'
import { Dropdown } from '@/components/ui/Dropdown'
import type { DropdownOption } from '@/components/ui/Dropdown'
import type { ImportedGame } from '@/games/game.types'
import { createMemoryStorage, summarizeReviewed } from '@/review/review.storage'
import type { ReviewedGameInfo } from '@/review/review.storage'
import { CLASSIFICATION_ALGORITHM_VERSION } from '@/review/review.types'
import type { ReviewResult } from '@/review/review.types'

const OPTIONS: DropdownOption<'all' | 'bullet' | 'blitz'>[] = [
  { value: 'all', label: 'All time controls' },
  { value: 'bullet', label: 'Bullet' },
  { value: 'blitz', label: 'Blitz' },
]

function Harness({ onChange }: { onChange: (value: string) => void }) {
  const [value, setValue] = useState<'all' | 'bullet' | 'blitz'>('all')
  return (
    <>
      <Dropdown
        label="Time control"
        value={value}
        options={OPTIONS}
        onChange={(next) => {
          setValue(next)
          onChange(next)
        }}
      />
      <p>outside</p>
    </>
  )
}

describe('Dropdown', () => {
  it('opens a listbox from the keyboard, moves with the arrows and selects with Enter', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const button = screen.getByRole('button', { name: 'Time control: All time controls' })
    expect(button).toHaveAttribute('aria-haspopup', 'listbox')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    fireEvent.keyDown(button, { key: 'ArrowDown' })
    const list = screen.getByRole('listbox', { name: 'Time control' })
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(within(list).getByRole('option', { name: 'All time controls' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(list.getAttribute('aria-activedescendant')).toMatch(/-opt-1$/)
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('bullet')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Time control: Bullet' })).toHaveFocus()
  })

  it('supports End, type-ahead, Escape, option clicks and closing on an outside click', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const button = screen.getByRole('button', { name: /Time control/ })
    fireEvent.click(button)
    const list = screen.getByRole('listbox')
    fireEvent.keyDown(list, { key: 'End' })
    expect(list.getAttribute('aria-activedescendant')).toMatch(/-opt-2$/)
    fireEvent.keyDown(list, { key: 'b' })
    expect(list.getAttribute('aria-activedescendant')).toMatch(/-opt-1$/)
    fireEvent.keyDown(list, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
    expect(button).toHaveFocus()

    fireEvent.click(button)
    fireEvent.pointerDown(screen.getByText('outside'))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    fireEvent.click(button)
    fireEvent.click(screen.getByRole('option', { name: 'Blitz' }))
    expect(onChange).toHaveBeenCalledWith('blitz')
  })
})

const GAME: ImportedGame = {
  provider: 'lichess',
  id: 'abc123',
  url: null,
  white: { username: 'Alice', rating: 1820 },
  black: { username: 'Bob', rating: 1755 },
  result: '0-1',
  termination: 'Resignation',
  timeControl: '3+2',
  category: 'blitz',
  playedAt: Date.UTC(2026, 10, 25),
  rated: true,
  variant: 'standard',
  pgn: '1. e4 e5 *',
}

const REVIEWED: ReviewedGameInfo = { gameKey: 'lichess:abc123', savedAt: 1, accuracy: { w: 71.26, b: 88.04 } }

function renderRow(username: string, reviewed?: ReviewedGameInfo) {
  const onOpen = vi.fn()
  render(
    <ul>
      <GameRowCard game={GAME} username={username} reviewed={reviewed} onOpen={onOpen} />
    </ul>,
  )
  return { onOpen, row: screen.getByRole('button', { name: 'Review the game Alice vs Bob' }) }
}

describe('GameRowCard', () => {
  it('shows both players with ratings, the time control, the platform and the result from the searched side', () => {
    const { row, onOpen } = renderRow('bob')
    expect(row).toHaveAttribute('data-outcome', 'win')
    expect(row).toHaveAttribute('data-reviewed', 'false')
    expect(within(row).getByText('Alice')).toBeInTheDocument()
    expect(within(row).getByText('1820')).toBeInTheDocument()
    expect(within(row).getByText('1755')).toBeInTheDocument()
    // Each rating directly follows its player's name (one visual unit).
    expect(within(row).getByText('1820').previousElementSibling).toHaveTextContent('Alice')
    expect(within(row).getByText('1755').previousElementSibling).toHaveTextContent('Bob')
    expect(within(row).getAllByText('3+2')[0]).toHaveAttribute('dir', 'ltr')
    expect(within(row).getByTestId('platform-mark')).toHaveTextContent('Lichess')
    expect(within(row).getByTestId('result-badge')).toHaveTextContent('Victory')
    expect(within(row).getByTestId('result-badge')).toHaveAttribute('data-outcome', 'win')
    expect(within(row).getByTestId('result-badge').querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(row).toHaveAccessibleDescription('Victory')
    expect(within(row).queryByTestId('reviewed-indicator')).not.toBeInTheDocument()
    fireEvent.click(row)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('shows the saved accuracy of the searched player when a review is cached', () => {
    const { row } = renderRow('Bob', REVIEWED)
    expect(row).toHaveAttribute('data-reviewed', 'true')
    expect(within(row).getByTestId('reviewed-indicator')).toHaveTextContent('88.0%')
    expect(row).toHaveAccessibleDescription('Victory Saved review · your accuracy 88.0%')
  })

  it('describes both accuracies when the searched player is not in the game', () => {
    const { row } = renderRow('someone-else', REVIEWED)
    expect(row).toHaveAttribute('data-outcome', 'none')
    expect(within(row).getByTestId('result-badge')).toHaveTextContent('0-1')
    expect(within(row).getByTestId('result-badge')).not.toHaveAttribute('data-outcome')
    expect(within(row).getByTestId('reviewed-indicator')).toHaveTextContent('Reviewed')
    expect(row).toHaveAccessibleDescription('0-1 Saved review · accuracy White 71.3%, Black 88.0%')
  })
})

function review(gameKey: string, w: number | null, b: number | null): ReviewResult {
  const player = (accuracy: number | null) => ({ counts: {}, unclassified: 0, accuracy, accuracyMoves: 0 })
  return {
    gameKey,
    contentHash: 'h',
    engine: { name: 'Stockfish', buildLabel: 'test', buildId: 'test', threads: 1, hashMb: 16 },
    settings: { depth: 16, verifyDepth: 20, verifyMs: 1000, multiPv: 1 },
    algorithmVersion: CLASSIFICATION_ALGORITHM_VERSION,
    createdAt: 0,
    moves: [],
    evals: [null],
    summary: { w: player(w), b: player(b), supported: {} },
  } as unknown as ReviewResult
}

describe('result badges', () => {
  it('labels a loss as Defeat from the searched side', () => {
    renderRow('alice')
    expect(screen.getByTestId('result-badge')).toHaveTextContent('Defeat')
    expect(screen.getByTestId('result-badge')).toHaveAttribute('data-outcome', 'loss')
  })
})

describe('saved review indicators', () => {
  it('keeps the newest valid review per game and skips corrupted records', () => {
    const map = summarizeReviewed([
      { cacheKey: 'a1', gameKey: 'g:a', savedAt: 10, result: review('g:a', 50, 60) },
      { cacheKey: 'a2', gameKey: 'g:a', savedAt: 20, result: review('g:a', 70, null) },
      { cacheKey: 'b1', gameKey: 'g:b', savedAt: 5, result: { moves: [] } },
      null,
    ])
    expect([...map.keys()]).toEqual(['g:a'])
    expect(map.get('g:a')).toEqual({ gameKey: 'g:a', savedAt: 20, accuracy: { w: 70, b: null } })
  })

  it('lists reviewed games from the memory storage', async () => {
    const storage = createMemoryStorage()
    await storage.putReview('k1', review('lichess:abc123', 71.2, 88))
    const map = await storage.listReviewed()
    expect(map.get('lichess:abc123')?.accuracy).toEqual({ w: 71.2, b: 88 })
  })
})
