import { describe, expect, it } from 'vitest'
import { ChessService } from '@/chess/chess.service'
import type { ChessResult, GameSnapshot } from '@/chess/chess.types'
import { parseUci } from '@/chess/notation.utils'
import { STARTING_FEN } from '@/chess/position.utils'

const CASTLING_FEN = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
const PROMOTION_FEN = '7k/4P3/8/8/8/8/8/K7 w - - 0 1'
const STALEMATE_FEN = '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'

function unwrap<T>(result: ChessResult<T>): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return result.value
}

function errorCode<T>(result: ChessResult<T>): string {
  return result.ok ? 'OK' : result.error.code
}

function tryMove(service: ChessService, uci: string): ChessResult<GameSnapshot> {
  return service.move(unwrap(parseUci(uci)))
}

function play(service: ChessService, ...ucis: string[]): void {
  for (const uci of ucis) unwrap(tryMove(service, uci))
}

function sans(service: ChessService): string[] {
  return service.getSnapshot().moves.map((move) => move.san)
}

describe('ChessService: basics', () => {
  it('starts from the standard position with White to move', () => {
    const snapshot = new ChessService().getSnapshot()
    expect(snapshot.fen).toBe(STARTING_FEN)
    expect(snapshot.turn).toBe('w')
    expect(snapshot.isStandardStart).toBe(true)
    expect(snapshot.moves).toHaveLength(0)
    expect(snapshot.isLive).toBe(true)
    expect(snapshot.status.status).toBe('ongoing')
    expect(snapshot.canUndo).toBe(false)
    expect(snapshot.canRedo).toBe(false)
  })

  it('has 20 legal moves at the start and 2 for the e2 pawn', () => {
    const service = new ChessService()
    expect(service.getLegalMoves()).toHaveLength(20)
    expect(
      service
        .getLegalMoves('e2')
        .map((move) => move.to)
        .sort(),
    ).toEqual(['e3', 'e4'])
  })

  it('returns frozen snapshots with a stable identity', () => {
    const service = new ChessService()
    const snapshot = service.getSnapshot()
    expect(Object.isFrozen(snapshot)).toBe(true)
    expect(Object.isFrozen(snapshot.moves)).toBe(true)
    expect(service.getSnapshot()).toBe(snapshot)
  })
})

describe('ChessService: moves', () => {
  it('accepts a legal move', () => {
    const service = new ChessService()
    play(service, 'e2e4')
    const snapshot = service.getSnapshot()
    expect(sans(service)).toEqual(['e4'])
    expect(snapshot.turn).toBe('b')
    expect(snapshot.fen.startsWith('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq')).toBe(true)
    expect(snapshot.lastMove?.uci).toBe('e2e4')
  })

  it('rejects an illegal move without touching the state', () => {
    const service = new ChessService()
    const before = service.getSnapshot()
    expect(errorCode(tryMove(service, 'e2e5'))).toBe('ILLEGAL_MOVE')
    expect(errorCode(tryMove(service, 'e4e5'))).toBe('ILLEGAL_MOVE')
    expect(service.getSnapshot()).toBe(before)
  })

  it('rejects a move by the wrong side', () => {
    const service = new ChessService()
    expect(errorCode(tryMove(service, 'e7e5'))).toBe('WRONG_TURN')
    expect(service.getSnapshot().moves).toHaveLength(0)
  })

  it('records captures and tracks captured pieces', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'd7d5', 'e4d5')
    const snapshot = service.getSnapshot()
    expect(snapshot.lastMove?.san).toBe('exd5')
    expect(snapshot.lastMove?.captured).toBe('p')
    expect(snapshot.captured.byWhite).toEqual(['p'])
    expect(snapshot.captured.byBlack).toEqual([])
    expect(snapshot.captured.isComplete).toBe(true)
    expect(snapshot.materialBalance).toBe(1)
  })

  it('castles kingside', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1')
    const snapshot = service.getSnapshot()
    expect(snapshot.lastMove?.san).toBe('O-O')
    expect(snapshot.lastMove?.isCastle).toBe(true)
    expect(snapshot.fen).toBe('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4')
  })

  it('castles queenside', () => {
    const service = new ChessService()
    unwrap(service.loadFen(CASTLING_FEN))
    play(service, 'e1c1')
    expect(service.getSnapshot().lastMove?.san).toBe('O-O-O')
    expect(service.getSnapshot().lastMove?.isCastle).toBe(true)
  })

  it('rejects castling through an attacked square', () => {
    const service = new ChessService()
    // Black rook on f8 attacks f1, which the white king would cross.
    unwrap(service.loadFen('5rk1/8/8/8/8/8/8/4K2R w K - 0 1'))
    expect(errorCode(tryMove(service, 'e1g1'))).toBe('ILLEGAL_MOVE')
    expect(service.getSnapshot().moves).toHaveLength(0)
  })

  it('handles en passant', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'a7a6', 'e4e5', 'd7d5')
    expect(service.getLegalMoves('e5').some((move) => move.to === 'd6' && move.isEnPassant)).toBe(true)
    play(service, 'e5d6')
    const snapshot = service.getSnapshot()
    expect(snapshot.lastMove?.san).toBe('exd6')
    expect(snapshot.lastMove?.isEnPassant).toBe(true)
    expect(snapshot.lastMove?.captured).toBe('p')
    expect(snapshot.fen.split(' ')[0]).toBe('rnbqkbnr/1pp1pppp/p2P4/8/8/8/PPPP1PPP/RNBQKBNR')
    expect(snapshot.captured.byWhite).toEqual(['p'])
  })
})

describe('ChessService: promotion', () => {
  it('asks for a promotion piece before committing', () => {
    const service = new ChessService()
    unwrap(service.loadFen(PROMOTION_FEN))
    expect(errorCode(tryMove(service, 'e7e8'))).toBe('PROMOTION_REQUIRED')
    expect(service.getSnapshot().moves).toHaveLength(0)
  })

  it('promotes to a queen', () => {
    const service = new ChessService()
    unwrap(service.loadFen(PROMOTION_FEN))
    play(service, 'e7e8q')
    const snapshot = service.getSnapshot()
    expect(snapshot.lastMove?.san).toBe('e8=Q+')
    expect(snapshot.lastMove?.uci).toBe('e7e8q')
    expect(snapshot.lastMove?.promotion).toBe('q')
    expect(snapshot.status.status).toBe('check')
  })

  it('supports underpromotion to a knight', () => {
    const service = new ChessService()
    unwrap(service.loadFen(PROMOTION_FEN))
    play(service, 'e7e8n')
    expect(service.getSnapshot().lastMove?.san).toBe('e8=N')
    expect(service.getSnapshot().lastMove?.promotion).toBe('n')
  })
})

describe('ChessService: game status', () => {
  it('detects check', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'f7f6', 'd1h5')
    expect(service.getSnapshot().lastMove?.san).toBe('Qh5+')
    expect(service.getSnapshot().status.status).toBe('check')
    expect(service.getSnapshot().status.isCheck).toBe(true)
  })

  it('detects checkmate (fool\'s mate) and then rejects moves', () => {
    const service = new ChessService()
    play(service, 'f2f3', 'e7e5', 'g2g4', 'd8h4')
    const snapshot = service.getSnapshot()
    expect(snapshot.lastMove?.san).toBe('Qh4#')
    expect(snapshot.status.status).toBe('checkmate')
    expect(snapshot.status.winner).toBe('b')
    expect(snapshot.status.isGameOver).toBe(true)
    expect(errorCode(tryMove(service, 'a2a3'))).toBe('GAME_OVER')
    expect(service.getLegalMoves()).toHaveLength(0)
  })

  it('detects stalemate', () => {
    const service = new ChessService()
    unwrap(service.loadFen(STALEMATE_FEN))
    const status = service.getSnapshot().status
    expect(status.status).toBe('stalemate')
    expect(status.isGameOver).toBe(true)
  })

  it('detects a draw by insufficient material', () => {
    const service = new ChessService()
    unwrap(service.loadFen('4k3/8/8/8/8/8/8/4K3 w - - 0 1'))
    const status = service.getSnapshot().status
    expect(status.status).toBe('draw')
    expect(status.drawReason).toBe('insufficient-material')
  })

  it('detects a draw by threefold repetition', () => {
    const service = new ChessService()
    play(service, 'g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8')
    const status = service.getSnapshot().status
    expect(status.status).toBe('draw')
    expect(status.drawReason).toBe('threefold-repetition')
  })
})

describe('ChessService: FEN', () => {
  it('loads a valid FEN and completes a 4-field FEN', () => {
    const service = new ChessService()
    unwrap(service.loadFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -'))
    expect(service.getSnapshot().fen).toBe('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    expect(service.getSnapshot().isStandardStart).toBe(false)
  })

  it('rejects invalid FEN without corrupting the current game', () => {
    const service = new ChessService()
    play(service, 'e2e4')
    const before = service.getSnapshot()
    expect(errorCode(service.loadFen('not a fen'))).toBe('INVALID_FEN')
    expect(errorCode(service.loadFen('4k3/8/8/8/8/8/8/4RK2 w - - 0 1'))).toBe('INVALID_FEN')
    expect(service.getSnapshot()).toBe(before)
    expect(sans(service)).toEqual(['e4'])
  })

  it('supports a custom start with Black to move and custom move numbers', () => {
    const service = new ChessService()
    unwrap(service.loadFen('4k3/8/8/8/8/8/4P3/4K3 b - - 0 17'))
    const start = service.getSnapshot()
    expect(start.turn).toBe('b')
    expect(start.isStandardStart).toBe(false)
    expect(start.captured.isComplete).toBe(false)
    play(service, 'e8d8', 'e2e4')
    const moves = service.getSnapshot().moves
    expect(moves.map((move) => move.moveNumber)).toEqual([17, 18])
    expect(moves.map((move) => move.color)).toEqual(['b', 'w'])
  })

  it('exports the displayed FEN and the live FEN separately', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5')
    unwrap(service.goTo(1))
    expect(service.getFen()).toBe(service.getSnapshot().moves[0]?.fenAfter)
    expect(service.getLiveFen()).toBe(service.getSnapshot().moves[1]?.fenAfter)
  })
})

describe('ChessService: PGN', () => {
  const ITALIAN = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5'

  it('imports a PGN main line', () => {
    const service = new ChessService()
    unwrap(service.loadPgn(ITALIAN))
    expect(sans(service)).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'])
    expect(service.getSnapshot().isLive).toBe(true)
  })

  it('exports PGN and can reload it into an equivalent game', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5')
    const pgn = service.exportPgn()
    expect(pgn).toContain('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5')

    const other = new ChessService()
    unwrap(other.loadPgn(pgn))
    expect(other.getSnapshot().fen).toBe(service.getSnapshot().fen)
    expect(sans(other)).toEqual(sans(service))
  })

  it('exports the whole live timeline even while viewing history', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5', 'g1f3')
    unwrap(service.goTo(1))
    expect(service.exportPgn()).toContain('1. e4 e5 2. Nf3')
  })

  it('rejects an invalid PGN without corrupting the current game', () => {
    const service = new ChessService()
    play(service, 'e2e4')
    const before = service.getSnapshot()
    expect(errorCode(service.loadPgn('1. e5'))).toBe('INVALID_PGN')
    expect(errorCode(service.loadPgn('   '))).toBe('INVALID_PGN')
    expect(service.getSnapshot()).toBe(before)
  })

  it('keeps a custom start FEN and headers through import and export', () => {
    // White castles queenside (rook lands on d1). Black then castles KINGSIDE:
    // queenside would be illegal because the rook on d1 attacks d8.
    const pgn = [
      '[White "Alice"]',
      '[SetUp "1"]',
      '[FEN "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"]',
      '',
      '1. O-O-O O-O *',
    ].join('\n')

    const service = new ChessService()
    unwrap(service.loadPgn(pgn))
    const snapshot = service.getSnapshot()
    expect(snapshot.isStandardStart).toBe(false)
    expect(snapshot.startFen).toBe('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    expect(sans(service)).toEqual(['O-O-O', 'O-O'])

    const exported = service.exportPgn()
    expect(exported).toContain('[White "Alice"]')
    expect(exported).toContain('[SetUp "1"]')
  })
})

describe('ChessService: undo / redo', () => {
  it('undoes and redoes a move', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5')
    unwrap(service.undo())
    expect(sans(service)).toEqual(['e4'])
    expect(service.getSnapshot().canRedo).toBe(true)
    expect(service.getSnapshot().turn).toBe('b')

    unwrap(service.redo())
    expect(sans(service)).toEqual(['e4', 'e5'])
    expect(service.getSnapshot().canRedo).toBe(false)
  })

  it('reports nothing to undo or redo', () => {
    const service = new ChessService()
    expect(errorCode(service.undo())).toBe('NOTHING_TO_UNDO')
    expect(errorCode(service.redo())).toBe('NOTHING_TO_REDO')
  })

  it('invalidates redo after a divergent move', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5')
    unwrap(service.undo())
    play(service, 'c7c5')
    expect(sans(service)).toEqual(['e4', 'c5'])
    expect(service.getSnapshot().canRedo).toBe(false)
    expect(errorCode(service.redo())).toBe('NOTHING_TO_REDO')
  })

  it('undo removes the latest live move even while viewing history', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5', 'g1f3')
    unwrap(service.goTo(1))
    unwrap(service.undo())
    expect(sans(service)).toEqual(['e4', 'e5'])
    expect(service.getSnapshot().isLive).toBe(true)
  })
})

describe('ChessService: history navigation', () => {
  it('views earlier positions without deleting later moves', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5', 'g1f3')
    const live = service.getSnapshot()

    unwrap(service.goTo(1))
    const viewed = service.getSnapshot()
    expect(viewed.isLive).toBe(false)
    expect(viewed.cursor).toBe(1)
    expect(viewed.moves).toHaveLength(3)
    expect(viewed.lastMove?.san).toBe('e4')
    expect(viewed.fen).toBe(live.moves[0]?.fenAfter)
    expect(viewed.turn).toBe('b')

    service.goToLive()
    expect(service.getSnapshot().isLive).toBe(true)
    expect(service.getSnapshot().fen).toBe(live.fen)
  })

  it('rejects moves on a historical position', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5')
    unwrap(service.goTo(1))
    expect(errorCode(tryMove(service, 'b8c6'))).toBe('NOT_LIVE')
    expect(service.getSnapshot().moves).toHaveLength(2)
  })

  it('supports start / previous / next / live navigation with clamping', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5')
    expect(service.goToStart().cursor).toBe(0)
    expect(service.getSnapshot().lastMove).toBeNull()
    expect(service.getSnapshot().fen).toBe(STARTING_FEN)
    expect(service.goToPrevious().cursor).toBe(0)
    expect(service.goToNext().cursor).toBe(1)
    expect(service.goToNext().cursor).toBe(2)
    expect(service.goToNext().cursor).toBe(2)
    expect(service.goToPrevious().cursor).toBe(1)
    expect(service.goToLive().cursor).toBe(2)
  })

  it('rejects invalid history indexes', () => {
    const service = new ChessService()
    play(service, 'e2e4')
    expect(errorCode(service.goTo(99))).toBe('INVALID_INDEX')
    expect(errorCode(service.goTo(-1))).toBe('INVALID_INDEX')
    expect(errorCode(service.goTo(1.5))).toBe('INVALID_INDEX')
  })

  it('recomputes captured pieces and material for the displayed position', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'd7d5', 'e4d5')
    unwrap(service.goTo(2))
    expect(service.getSnapshot().captured.byWhite).toEqual([])
    expect(service.getSnapshot().materialBalance).toBe(0)
  })
})

describe('ChessService: restart and new game', () => {
  it('restart returns to the session start and clears moves and redo', () => {
    const service = new ChessService()
    unwrap(service.loadFen(CASTLING_FEN))
    play(service, 'e1g1')
    unwrap(service.undo())
    const snapshot = service.restart()
    expect(snapshot.moves).toHaveLength(0)
    expect(snapshot.canRedo).toBe(false)
    expect(snapshot.fen).toBe(CASTLING_FEN)
  })

  it('newGame returns to the standard starting position', () => {
    const service = new ChessService()
    unwrap(service.loadFen(CASTLING_FEN))
    const snapshot = service.newGame()
    expect(snapshot.fen).toBe(STARTING_FEN)
    expect(snapshot.isStandardStart).toBe(true)
    expect(snapshot.moves).toHaveLength(0)
  })
})