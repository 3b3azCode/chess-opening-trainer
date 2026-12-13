import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CapturedPieces } from '@/components/board/CapturedPieces'
import { PlayerBar } from '@/components/workspace/PlayerBar'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { computeBoardSize } from '@/hooks/useBoardSize'
import { createChessStore } from '@/stores/chess.store'
import { getPieceTheme } from '@/themes'

const theme = getPieceTheme()
const OPTIONS = { reservedWidth: 24, reservedHeight: 88 }

describe('computeBoardSize', () => {
  it('fits the smaller of width and height on wide layouts', () => {
    expect(computeBoardSize(628, 680, true, OPTIONS)).toBe(592)
    expect(computeBoardSize(500, 1000, true, OPTIONS)).toBe(476)
  })

  it('ignores the height on narrow (stacked) layouts', () => {
    expect(computeBoardSize(310, 100, false, OPTIONS)).toBe(286)
  })

  it('never goes below the minimum size and returns whole pixels', () => {
    expect(computeBoardSize(50, 50, true, OPTIONS)).toBe(160)
    expect(computeBoardSize(400.7, 900, true, { ...OPTIONS, minSize: 100 })).toBe(376)
  })
})

describe('CapturedPieces', () => {
  it('groups pieces from lowest to highest value using theme images', () => {
    const { container } = render(
      <CapturedPieces pieces={['q', 'p', 'n', 'p']} capturedColor="b" advantage={0} theme={theme} />,
    )
    const sources = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))
    expect(sources).toEqual([
      '/pieces/cburnett/bP.svg',
      '/pieces/cburnett/bP.svg',
      '/pieces/cburnett/bN.svg',
      '/pieces/cburnett/bQ.svg',
    ])
    expect(screen.getByLabelText('Captured: 2 pawns, 1 knight, 1 queen')).toBeInTheDocument()
  })

  it('shows the material advantage only when positive', () => {
    const { rerender } = render(
      <CapturedPieces pieces={['q']} capturedColor="b" advantage={8} theme={theme} />,
    )
    expect(screen.getByText('+8')).toBeInTheDocument()
    rerender(<CapturedPieces pieces={[]} capturedColor="b" advantage={-3} theme={theme} />)
    expect(screen.queryByText(/^\+/)).toBeNull()
    expect(screen.getByLabelText('No captures')).toBeInTheDocument()
  })
})

describe('PlayerBar', () => {
  const captured = { byWhite: ['q'] as const, byBlack: ['p', 'p'] as const, isComplete: true }

  it('shows a neutral side name, the turn marker and the side advantage', () => {
    render(<PlayerBar color="w" turn="w" captured={captured} materialBalance={8} theme={theme} />)
    const bar = screen.getByTestId('player-bar-w')
    expect(within(bar).getByText('White')).toBeInTheDocument()
    expect(within(bar).getByText('to move')).toBeInTheDocument()
    expect(within(bar).getByText('+8')).toBeInTheDocument()
  })

  it('mirrors the balance for Black and hides the turn marker when not to move', () => {
    render(<PlayerBar color="b" turn="w" captured={captured} materialBalance={-2} theme={theme} />)
    const bar = screen.getByTestId('player-bar-b')
    expect(within(bar).getByText('Black')).toBeInTheDocument()
    expect(within(bar).queryByText('to move')).toBeNull()
    expect(within(bar).getByText('+2')).toBeInTheDocument()
  })
})

describe('PlayerBar game over', () => {
  it('hides the turn marker when the game is over', () => {
    const captured = { byWhite: [], byBlack: [], isComplete: true }
    render(<PlayerBar color="w" turn="w" isGameOver captured={captured} materialBalance={0} theme={theme} />)
    expect(screen.queryByText('to move')).toBeNull()
  })
})

describe('ChessWorkspace', () => {
  it('renders player bars, inactive evaluation bar, board and panel', () => {
    render(<ChessWorkspace store={createChessStore()} panel={<h2>Panel content</h2>} />)
    expect(screen.getByRole('region', { name: 'Board' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Evaluation bar inactive/ })).toBeInTheDocument()
    expect(screen.getByTestId('chess-board')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Workspace panel' })).toHaveTextContent('Panel content')
    expect(screen.getByTestId('player-bar-w')).toBeInTheDocument()
    expect(screen.getByTestId('player-bar-b')).toBeInTheDocument()
  })

  it('puts the side at the bottom that matches the orientation', () => {
    const store = createChessStore()
    store.getState().setOrientation('b')
    render(<ChessWorkspace store={store} panel={null} />)
    const bars = screen.getAllByTestId(/^player-bar-/)
    expect(bars.map((bar) => bar.dataset.testid)).toEqual(['player-bar-w', 'player-bar-b'])
  })

  it('hands the taken pieces of each side to a custom player bar', () => {
    const store = createChessStore()
    store.getState().loadPgn('1. e4 d5 2. exd5 Qxd5 3. Nc3 Qxg2 4. Bxg2 *')
    render(<ChessWorkspace store={store} panel={null} renderPlayerBar={(color, captures) => <div data-testid={`bar-${color}`}>{captures}</div>} />)
    expect(within(screen.getByTestId('bar-w')).getByLabelText('Captured: 1 pawn, 1 queen')).toBeInTheDocument()
    expect(within(screen.getByTestId('bar-w')).getByText('+8')).toBeInTheDocument()
    expect(within(screen.getByTestId('bar-b')).getByLabelText('Captured: 2 pawns')).toBeInTheDocument()
  })

  it('evaluation bar shows no numbers', () => {
    render(<ChessWorkspace store={createChessStore()} panel={null} />)
    const evalBar = screen.getByRole('img', { name: /Evaluation bar inactive/ })
    expect(evalBar.textContent).not.toMatch(/\d/)
  })
})
