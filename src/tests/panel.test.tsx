import { StrictMode } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { StoreApi } from 'zustand/vanilla'
import { GameStatus } from '@/components/workspace/GameStatus'
import { MoveHistory } from '@/components/workspace/MoveHistory'
import { buildMoveRows, moveLabel } from '@/components/workspace/moveRows'
import { PositionIO } from '@/components/workspace/PositionIO'
import { statusText } from '@/components/workspace/statusText'
import { WorkspaceControls } from '@/components/workspace/WorkspaceControls'
import { isTypingTarget, useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { createChessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'

function play(store: StoreApi<ChessStore>, ...moves: [string, string][]): void {
  for (const [from, to] of moves) {
    // Test helper: squares are literal and valid.
    expect(store.getState().tryMove(from as never, to as never)).toBe('moved')
  }
}

describe('buildMoveRows', () => {
  it('pairs moves into numbered rows', () => {
    const store = createChessStore()
    play(store, ['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'])
    expect(buildMoveRows(store.getState().snapshot.moves)).toEqual([
      { number: 1, white: { san: 'e4', ply: 1 }, black: { san: 'e5', ply: 2 } },
      { number: 2, white: { san: 'Nf3', ply: 3 }, black: null },
    ])
  })

  it('handles a custom start with Black to move and a high move number', () => {
    const store = createChessStore()
    store.getState().loadFen('4k3/8/8/8/8/8/4P3/4K3 b - - 0 23')
    play(store, ['e8', 'd8'], ['e2', 'e4'], ['d8', 'c8'])
    const rows = buildMoveRows(store.getState().snapshot.moves)
    expect(rows).toEqual([
      { number: 23, white: null, black: { san: 'Kd8', ply: 1 } },
      { number: 24, white: { san: 'e4', ply: 2 }, black: { san: 'Kc8', ply: 3 } },
    ])
    const [first] = store.getState().snapshot.moves
    expect(first && moveLabel(first)).toBe('23... Kd8')
  })
})

describe('statusText', () => {
  it('describes turn and check', () => {
    const store = createChessStore()
    expect(statusText(store.getState().snapshot)).toBe('White to move')
    play(store, ['e2', 'e4'], ['f7', 'f5'], ['d1', 'h5'])
    expect(statusText(store.getState().snapshot)).toBe('Black to move, in check')
  })

  it('describes checkmate with the winner', () => {
    const store = createChessStore()
    play(store, ['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4'])
    expect(statusText(store.getState().snapshot)).toBe('Checkmate. Black wins')
  })

  it('describes stalemate and draws', () => {
    const store = createChessStore()
    store.getState().loadFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(statusText(store.getState().snapshot)).toBe('Stalemate. Draw')
    store.getState().loadFen('8/8/8/8/8/8/8/k6K w - - 0 1')
    expect(statusText(store.getState().snapshot)).toBe('Draw by insufficient material')
  })
})

describe('GameStatus', () => {
  it('shows the history notice and a dismissible error', () => {
    const store = createChessStore()
    play(store, ['e2', 'e4'], ['e7', 'e5'])
    store.getState().goToPrevious()
    const onDismiss = vi.fn()
    render(
      <GameStatus
        snapshot={store.getState().snapshot}
        error={{ code: 'NOT_LIVE', message: 'Return to the latest position before making a move.' }}
        onDismissError={onDismiss}
      />,
    )
    expect(screen.getByText(/Viewing after 1\. e4\./)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Return to the latest position')
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss message' }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})

describe('MoveHistory', () => {
  it('shows an empty state without moves', () => {
    render(<MoveHistory moves={[]} cursor={0} onSelect={() => {}} />)
    expect(screen.getByText(/No moves yet/)).toBeInTheDocument()
  })

  it('marks the current move and navigates on click', () => {
    const store = createChessStore()
    play(store, ['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'])
    const onSelect = vi.fn()
    render(<MoveHistory moves={store.getState().snapshot.moves} cursor={2} onSelect={onSelect} />)
    expect(screen.getByRole('button', { name: 'Black move 1: e5' })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('button', { name: 'White move 1: e4' })).not.toHaveAttribute('aria-current')
    fireEvent.click(screen.getByRole('button', { name: 'White move 2: Nf3' }))
    expect(onSelect).toHaveBeenCalledWith(3)
  })

  it('shows "..." for a Black-first row', () => {
    const store = createChessStore()
    store.getState().loadFen('4k3/8/8/8/8/8/4P3/4K3 b - - 0 23')
    play(store, ['e8', 'd8'])
    render(<MoveHistory moves={store.getState().snapshot.moves} cursor={1} onSelect={() => {}} />)
    expect(screen.getByText('23.')).toBeInTheDocument()
    expect(screen.getByText('...')).toBeInTheDocument()
  })
})

describe('WorkspaceControls', () => {
  it('disables what cannot be done in a fresh game', () => {
    render(<WorkspaceControls store={createChessStore()} />)
    for (const name of ['First move', 'Previous move', 'Next move', 'Last move', 'Undo move', 'Redo move', 'Restart from initial position', 'New game', 'Clear arrows and marks']) {
      expect(screen.getByRole('button', { name })).toBeDisabled()
    }
    expect(screen.getByRole('button', { name: 'Flip board' })).toBeEnabled()
  })

  it('wires buttons to store actions and updates disabled states', () => {
    const store = createChessStore()
    render(<WorkspaceControls store={store} />)
    act(() => play(store, ['e2', 'e4'], ['e7', 'e5']))

    fireEvent.click(screen.getByRole('button', { name: 'Previous move' }))
    expect(store.getState().snapshot.cursor).toBe(1)
    expect(screen.getByRole('button', { name: 'Next move' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    expect(store.getState().snapshot.isLive).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Undo move' }))
    expect(store.getState().snapshot.moves).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Redo move' }))
    expect(store.getState().snapshot.moves).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'Flip board' }))
    expect(store.getState().orientation).toBe('b')

    act(() => store.getState().toggleUserArrow('g1', 'f3', 'green'))
    fireEvent.click(screen.getByRole('button', { name: 'Clear arrows and marks' }))
    expect(store.getState().annotations).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'New game' }))
    expect(store.getState().snapshot.moves).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'New game' })).toBeDisabled()
  })

  it('exposes keyboard shortcuts on navigation buttons', () => {
    render(<WorkspaceControls store={createChessStore()} />)
    expect(screen.getByRole('button', { name: 'Previous move' })).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft')
    expect(screen.getByRole('button', { name: 'Flip board' })).toHaveAttribute('aria-keyshortcuts', 'F')
  })
})

describe('PositionIO', () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

  afterEach(() => {
    if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
  })

  function open(store = createChessStore()) {
    render(<PositionIO store={store} />)
    fireEvent.click(screen.getByRole('button', { name: 'Import / Export' }))
    return store
  }

  it('is collapsed by default and toggles with aria-expanded', () => {
    render(<PositionIO store={createChessStore()} />)
    const toggle = screen.getByRole('button', { name: 'Import / Export' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Load FEN')).toBeNull()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
  })

  it('exports the shown FEN and the whole-game PGN', () => {
    const store = createChessStore()
    play(store, ['e2', 'e4'], ['e7', 'e5'])
    store.getState().goToPrevious()
    open(store)
    expect(screen.getByLabelText('FEN (shown position)')).toHaveValue(store.getState().snapshot.fen)
    expect((screen.getByLabelText('PGN (whole game)') as HTMLTextAreaElement).value).toContain('1. e4 e5')
  })

  it('copies with the clipboard API', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const store = open()
    fireEvent.click(screen.getByRole('button', { name: 'Copy FEN (shown position)' }))
    await waitFor(() => expect(screen.getByText('Copied')).toBeInTheDocument())
    expect(writeText).toHaveBeenCalledWith(store.getState().snapshot.fen)
  })

  it('shows a manual-copy fallback when the clipboard fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Copy PGN (whole game)' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Copy failed')
  })

  it('rejects an invalid FEN inline without changing the game', () => {
    const store = createChessStore()
    play(store, ['e2', 'e4'])
    const before = store.getState().snapshot
    open(store)
    fireEvent.change(screen.getByLabelText('Load FEN'), { target: { value: 'not a fen' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Load' })[0]!)
    expect(screen.getByRole('alert')).toHaveTextContent(/FEN/)
    expect(screen.getByLabelText('Load FEN')).toHaveAttribute('aria-invalid', 'true')
    expect(store.getState().snapshot).toBe(before)
    expect(store.getState().lastError).toBeNull()
  })

  it('loads a valid PGN and clears the field', () => {
    const store = open()
    fireEvent.change(screen.getByLabelText('Load PGN'), { target: { value: '1. e4 e5 2. Nf3 Nc6 3. Bc4 *' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Load' })[1]!)
    expect(store.getState().snapshot.moves.map((m) => m.san)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])
    expect(screen.getByLabelText('Load PGN')).toHaveValue('')
  })
})

function ShortcutHost({ store }: { store: StoreApi<ChessStore> }) {
  useBoardShortcuts(store)
  return <input aria-label="Some text field" />
}

describe('useBoardShortcuts', () => {
  function setup() {
    const store = createChessStore()
    play(store, ['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'])
    const view = render(
      <StrictMode>
        <ShortcutHost store={store} />
      </StrictMode>,
    )
    return { store, view }
  }

  it('navigates with arrows / Home / End exactly once per key under StrictMode', () => {
    const { store } = setup()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(store.getState().snapshot.cursor).toBe(2)
    fireEvent.keyDown(window, { key: 'Home' })
    expect(store.getState().snapshot.cursor).toBe(0)
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(store.getState().snapshot.cursor).toBe(1)
    fireEvent.keyDown(window, { key: 'End' })
    expect(store.getState().snapshot.cursor).toBe(3)
  })

  it('flips with F, but not on key repeat', () => {
    const { store } = setup()
    fireEvent.keyDown(window, { key: 'f' })
    expect(store.getState().orientation).toBe('b')
    fireEvent.keyDown(window, { key: 'F', repeat: true })
    expect(store.getState().orientation).toBe('b')
  })

  it('ignores keys while typing, with modifiers, and during promotion', () => {
    const { store } = setup()
    fireEvent.keyDown(screen.getByLabelText('Some text field'), { key: 'ArrowLeft' })
    fireEvent.keyDown(window, { key: 'ArrowLeft', ctrlKey: true })
    expect(store.getState().snapshot.cursor).toBe(3)

    store.getState().loadFen('1r6/P7/8/8/8/8/8/k6K w - - 0 1')
    store.getState().tryMove('a7', 'a8')
    fireEvent.keyDown(window, { key: 'f' })
    expect(store.getState().orientation).toBe('w')
  })

  it('removes its listener on unmount', () => {
    const { store, view } = setup()
    view.unmount()
    fireEvent.keyDown(window, { key: 'Home' })
    expect(store.getState().snapshot.cursor).toBe(3)
  })

  it('isTypingTarget recognizes text fields', () => {
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true)
    expect(isTypingTarget(document.createElement('button'))).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})
