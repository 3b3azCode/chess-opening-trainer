import { beforeEach, describe, expect, it } from 'vitest'
import type { StoreApi } from 'zustand/vanilla'
import { ChessService, STARTING_FEN } from '@/chess'
import { createChessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'

// White pawn a7 can promote on a8 (push) or b8 (capture of the black rook).
const PROMOTION_FEN = '1r6/P7/8/8/8/8/8/k6K w - - 0 1'

let store: StoreApi<ChessStore>
const state = (): ChessStore => store.getState()

beforeEach(() => {
  store = createChessStore()
})

describe('initial state', () => {
  it('starts from the standard position with no interaction state', () => {
    expect(state().snapshot.fen).toBe(STARTING_FEN)
    expect(state().selectedSquare).toBeNull()
    expect(state().legalTargets).toHaveLength(0)
    expect(state().pendingPromotion).toBeNull()
    expect(state().orientation).toBe('w')
    expect(state().annotations).toHaveLength(0)
    expect(state().checkSquare).toBeNull()
    expect(state().lastError).toBeNull()
  })
})

describe('selectSquare (click-to-move)', () => {
  it('selects a piece of the side to move and exposes its legal targets', () => {
    state().selectSquare('e2')
    expect(state().selectedSquare).toBe('e2')
    expect(state().legalTargets.map((m) => m.to).sort()).toEqual(['e3', 'e4'])
  })

  it('does not select an opponent piece or an empty square', () => {
    state().selectSquare('e7')
    expect(state().selectedSquare).toBeNull()
    state().selectSquare('e4')
    expect(state().selectedSquare).toBeNull()
  })

  it('moves when a legal target is clicked', () => {
    state().selectSquare('g1')
    state().selectSquare('f3')
    expect(state().snapshot.moves.map((m) => m.san)).toEqual(['Nf3'])
    expect(state().selectedSquare).toBeNull()
    expect(state().legalTargets).toHaveLength(0)
  })

  it('deselects when the selected square is clicked again', () => {
    state().selectSquare('e2')
    state().selectSquare('e2')
    expect(state().selectedSquare).toBeNull()
  })

  it('switches selection to another own piece', () => {
    state().selectSquare('e2')
    state().selectSquare('d2')
    expect(state().selectedSquare).toBe('d2')
    expect(state().snapshot.moves).toHaveLength(0)
  })

  it('does not select pieces while viewing history when variations are not allowed', () => {
    store = createChessStore(new ChessService())
    state().tryMove('e2', 'e4')
    state().goToStart()
    state().selectSquare('d2')
    expect(state().selectedSquare).toBeNull()
  })

  it('selects pieces on a historical position when variations are allowed', () => {
    state().tryMove('e2', 'e4')
    state().goToStart()
    state().selectSquare('d2')
    expect(state().selectedSquare).toBe('d2')
  })
})

describe('tryMove', () => {
  it('plays a legal move', () => {
    expect(state().tryMove('e2', 'e4')).toBe('moved')
    expect(state().snapshot.moves).toHaveLength(1)
    expect(state().lastError).toBeNull()
  })

  it('rejects an illegal move without changing the game', () => {
    const before = state().snapshot
    expect(state().tryMove('e2', 'e5')).toBe('rejected')
    expect(state().snapshot).toBe(before)
    expect(state().lastError?.code).toBe('ILLEGAL_MOVE')
  })

  it('reports the wrong side moving', () => {
    expect(state().tryMove('e7', 'e5')).toBe('rejected')
    expect(state().lastError?.code).toBe('WRONG_TURN')
  })

  it('creates a variation from a historical position and keeps the original line', () => {
    state().tryMove('e2', 'e4')
    state().tryMove('e7', 'e5')
    state().goTo(1)
    expect(state().tryMove('c7', 'c5')).toBe('moved')
    expect(state().snapshot.moves.map((m) => m.san)).toEqual(['e4', 'c5'])
    expect(state().snapshot.lineKind).toBe('variation')
    state().goToNode(state().snapshot.nodeIds[0] as string)
    expect(state().snapshot.moves.map((m) => m.san)).toEqual(['e4', 'e5'])
    expect(state().snapshot.lineKind).toBe('main')
  })

  it('reports moves on a historical position when variations are not allowed', () => {
    store = createChessStore(new ChessService())
    state().tryMove('e2', 'e4')
    state().goToStart()
    expect(state().tryMove('d2', 'd4')).toBe('rejected')
    expect(state().lastError?.code).toBe('NOT_LIVE')
  })

  it('clears the error after a successful move', () => {
    state().tryMove('e2', 'e5')
    state().tryMove('e2', 'e4')
    expect(state().lastError).toBeNull()
  })
})

describe('promotion', () => {
  beforeEach(() => {
    expect(state().loadFen(PROMOTION_FEN)).toBe(true)
  })

  it('opens a pending promotion instead of moving', () => {
    const before = state().snapshot
    expect(state().tryMove('a7', 'a8')).toBe('promotion-pending')
    expect(state().pendingPromotion).toEqual({ from: 'a7', to: 'a8', color: 'w' })
    expect(state().snapshot).toBe(before)
  })

  it('also opens it through click-to-move', () => {
    state().selectSquare('a7')
    state().selectSquare('b8')
    expect(state().pendingPromotion).toEqual({ from: 'a7', to: 'b8', color: 'w' })
  })

  it('confirms with the chosen piece', () => {
    state().tryMove('a7', 'b8')
    expect(state().confirmPromotion('n')).toBe(true)
    expect(state().pendingPromotion).toBeNull()
    expect(state().snapshot.moves[0]?.san).toBe('axb8=N')
  })

  it('cancel restores the position untouched', () => {
    const before = state().snapshot
    state().tryMove('a7', 'a8')
    state().cancelPromotion()
    expect(state().pendingPromotion).toBeNull()
    expect(state().snapshot).toBe(before)
    expect(state().snapshot.moves).toHaveLength(0)
  })

  it('blocks other moves and selection while pending', () => {
    state().tryMove('a7', 'a8')
    expect(state().tryMove('h1', 'h2')).toBe('rejected')
    state().selectSquare('h1')
    expect(state().selectedSquare).toBeNull()
    expect(state().pendingPromotion).not.toBeNull()
  })

  it('confirmPromotion without a pending promotion does nothing', () => {
    state().tryMove('a7', 'a8')
    state().cancelPromotion()
    expect(state().confirmPromotion('q')).toBe(false)
    expect(state().snapshot.moves).toHaveLength(0)
  })
})

describe('check square', () => {
  it('marks the king of the side in check', () => {
    state().tryMove('e2', 'e4')
    state().tryMove('f7', 'f5')
    state().tryMove('d1', 'h5')
    expect(state().snapshot.status.isCheck).toBe(true)
    expect(state().checkSquare).toBe('e8')
  })

  it('follows the displayed position when navigating', () => {
    state().tryMove('e2', 'e4')
    state().tryMove('f7', 'f5')
    state().tryMove('d1', 'h5')
    state().goToPrevious()
    expect(state().checkSquare).toBeNull()
    state().goToLive()
    expect(state().checkSquare).toBe('e8')
  })
})

describe('history and game commands', () => {
  beforeEach(() => {
    state().tryMove('e2', 'e4')
    state().tryMove('e7', 'e5')
  })

  it('undo and redo', () => {
    state().undo()
    expect(state().snapshot.moves).toHaveLength(1)
    state().redo()
    expect(state().snapshot.moves.map((m) => m.san)).toEqual(['e4', 'e5'])
  })

  it('reports nothing to redo', () => {
    state().redo()
    expect(state().lastError?.code).toBe('NOTHING_TO_REDO')
  })

  it('navigation moves the cursor and clears the selection', () => {
    state().selectSquare('g1')
    state().goToStart()
    expect(state().snapshot.cursor).toBe(0)
    expect(state().selectedSquare).toBeNull()
    state().goToNext()
    expect(state().snapshot.cursor).toBe(1)
    state().goTo(2)
    expect(state().snapshot.isLive).toBe(true)
  })

  it('goTo with an invalid index keeps the state and reports an error', () => {
    const before = state().snapshot
    state().goTo(9)
    expect(state().snapshot).toBe(before)
    expect(state().lastError?.code).toBe('INVALID_INDEX')
  })

  it('restart and newGame return to the start', () => {
    state().restart()
    expect(state().snapshot.moves).toHaveLength(0)
    state().tryMove('d2', 'd4')
    state().newGame()
    expect(state().snapshot.fen).toBe(STARTING_FEN)
  })

  it('rejects an invalid FEN or PGN without changing the game', () => {
    const before = state().snapshot
    expect(state().loadFen('not a fen')).toBe(false)
    expect(state().lastError?.code).toBe('INVALID_FEN')
    expect(state().loadPgn('')).toBe(false)
    expect(state().lastError?.code).toBe('INVALID_PGN')
    expect(state().snapshot).toBe(before)
  })

  it('loads a PGN and exports the live timeline', () => {
    expect(state().loadPgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 *')).toBe(true)
    state().goToStart()
    expect(state().exportPgn()).toContain('3. Bc4')
  })

  it('clearError removes the error', () => {
    state().tryMove('a2', 'a5')
    state().clearError()
    expect(state().lastError).toBeNull()
  })
})

describe('orientation', () => {
  it('flips and sets orientation', () => {
    state().flipBoard()
    expect(state().orientation).toBe('b')
    state().flipBoard()
    expect(state().orientation).toBe('w')
    state().setOrientation('b')
    expect(state().orientation).toBe('b')
  })
})

describe('annotations', () => {
  it('toggles a user arrow on and off', () => {
    state().toggleUserArrow('e2', 'e4', 'green')
    expect(state().annotations).toEqual([
      { kind: 'arrow', owner: 'user', from: 'e2', to: 'e4', color: 'green' },
    ])
    state().toggleUserArrow('e2', 'e4', 'green')
    expect(state().annotations).toHaveLength(0)
  })

  it('a different color replaces the same arrow', () => {
    state().toggleUserArrow('e2', 'e4', 'green')
    state().toggleUserArrow('e2', 'e4', 'red')
    expect(state().annotations).toHaveLength(1)
    expect(state().annotations[0]?.color).toBe('red')
  })

  it('ignores zero-length arrows and toggles square marks', () => {
    state().toggleUserArrow('e2', 'e2', 'green')
    expect(state().annotations).toHaveLength(0)
    state().toggleUserSquare('d5', 'blue')
    expect(state().annotations).toHaveLength(1)
    state().toggleUserSquare('d5', 'blue')
    expect(state().annotations).toHaveLength(0)
  })

  it('owners coexist and are replaced or cleared independently', () => {
    state().toggleUserArrow('e2', 'e4', 'green')
    state().setAnnotations('engine', [
      { kind: 'arrow', owner: 'engine', from: 'g1', to: 'f3', color: 'blue' },
    ])
    state().setAnnotations('hint', [
      { kind: 'square', owner: 'hint', square: 'c4', color: 'orange' },
    ])
    expect(state().annotations).toHaveLength(3)

    state().setAnnotations('engine', [])
    expect(state().annotations.map((a) => a.owner).sort()).toEqual(['hint', 'user'])

    state().clearAnnotations('user')
    expect(state().annotations.map((a) => a.owner)).toEqual(['hint'])

    state().clearAnnotations()
    expect(state().annotations).toHaveLength(0)
  })

  it('setAnnotations forces the given owner', () => {
    state().setAnnotations('hint', [
      { kind: 'square', owner: 'user', square: 'c4', color: 'orange' },
    ])
    expect(state().annotations[0]?.owner).toBe('hint')
  })

  it('a position change clears user annotations but keeps other owners', () => {
    state().toggleUserArrow('e2', 'e4', 'green')
    state().setAnnotations('engine', [
      { kind: 'arrow', owner: 'engine', from: 'g1', to: 'f3', color: 'blue' },
    ])
    state().tryMove('e2', 'e4')
    expect(state().annotations.map((a) => a.owner)).toEqual(['engine'])
  })

  it('navigation that does not move the cursor keeps user annotations', () => {
    state().toggleUserArrow('e2', 'e4', 'green')
    state().goToLive()
    expect(state().annotations).toHaveLength(1)
  })

  it('newGame clears every owner', () => {
    state().setAnnotations('engine', [
      { kind: 'arrow', owner: 'engine', from: 'g1', to: 'f3', color: 'blue' },
    ])
    state().newGame()
    expect(state().annotations).toHaveLength(0)
  })
})

describe('store isolation', () => {
  it('separate stores do not share game state', () => {
    const other = createChessStore()
    state().tryMove('e2', 'e4')
    expect(other.getState().snapshot.moves).toHaveLength(0)
  })
})

describe('rules through the store (click-to-move)', () => {
  it('offers and plays castling on both sides', () => {
    expect(state().loadFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')).toBe(true)
    state().selectSquare('e1')
    const targets = state().legalTargets.map((m) => m.to)
    expect(targets).toEqual(expect.arrayContaining(['g1', 'c1']))
    state().selectSquare('g1')
    state().selectSquare('e8')
    state().selectSquare('c8')
    expect(state().snapshot.moves.map((m) => m.san)).toEqual(['O-O', 'O-O-O'])
    expect(state().snapshot.moves.every((m) => m.isCastle)).toBe(true)
  })

  it('offers en passant as a capture and records the captured pawn', () => {
    state().tryMove('e2', 'e4')
    state().tryMove('a7', 'a6')
    state().tryMove('e4', 'e5')
    state().tryMove('d7', 'd5')
    state().selectSquare('e5')
    const ep = state().legalTargets.find((m) => m.to === 'd6')
    expect(ep?.isEnPassant).toBe(true)
    expect(ep?.captured).toBe('p')
    state().selectSquare('d6')
    const last = state().snapshot.lastMove
    expect(last?.san).toBe('exd6')
    expect(last?.isEnPassant).toBe(true)
    expect(state().snapshot.captured.byWhite).toEqual(['p'])
  })

  it('supports under-promotion to rook and bishop', () => {
    state().loadFen('1r6/P7/8/8/8/8/8/k6K w - - 0 1')
    state().tryMove('a7', 'a8')
    state().confirmPromotion('r')
    expect(state().snapshot.lastMove?.san).toBe('a8=R+')
    state().undo()
    state().tryMove('a7', 'b8')
    state().confirmPromotion('b')
    expect(state().snapshot.lastMove?.san).toBe('axb8=B')
  })

  it('locks the board after checkmate', () => {
    state().tryMove('f2', 'f3')
    state().tryMove('e7', 'e5')
    state().tryMove('g2', 'g4')
    state().tryMove('d8', 'h4')
    expect(state().snapshot.status.status).toBe('checkmate')
    expect(state().checkSquare).toBe('e1')
    state().selectSquare('e1')
    expect(state().selectedSquare).toBeNull()
    expect(state().tryMove('a2', 'a3')).toBe('rejected')
    expect(state().lastError?.code).toBe('GAME_OVER')
  })

  it('round-trips FEN and PGN between stores', () => {
    for (const [from, to] of [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4'], ['g8', 'f6'], ['e1', 'g1']] as const) {
      expect(state().tryMove(from, to)).toBe('moved')
    }
    const other = createChessStore()
    expect(other.getState().loadPgn(state().exportPgn())).toBe(true)
    expect(other.getState().snapshot.fen).toBe(state().snapshot.fen)
    expect(other.getState().snapshot.moves.map((m) => m.san)).toEqual(state().snapshot.moves.map((m) => m.san))

    const third = createChessStore()
    expect(third.getState().loadFen(state().snapshot.fen)).toBe(true)
    expect(third.getState().snapshot.fen).toBe(state().snapshot.fen)
  })
})
