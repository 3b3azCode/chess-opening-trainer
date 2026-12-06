import { describe, expect, it } from 'vitest'
import { ChessService, ROOT_NODE_ID } from '@/chess'
import type { Square } from '@/chess'

function play(service: ChessService, ...moves: string[]): void {
  for (const move of moves) {
    const result = service.move({ from: move.slice(0, 2) as Square, to: move.slice(2, 4) as Square, promotion: move[4] as never })
    if (!result.ok) throw new Error(`${move}: ${result.error.message}`)
  }
}

const sans = (service: ChessService): string => service.getSnapshot().moves.map((m) => m.san).join(' ')

function italian(): ChessService {
  const service = new ChessService()
  service.setAllowBranching(true)
  play(service, 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'f3g5')
  return service
}

describe('ChessService variations', () => {
  it('rejects historical moves when branching is off (legacy behavior)', () => {
    const service = new ChessService()
    play(service, 'e2e4', 'e7e5')
    service.goToPrevious()
    const result = service.move({ from: 'g1', to: 'f3' })
    expect(!result.ok && result.error.code).toBe('NOT_LIVE')
  })

  it('plays a different move from a historical position and preserves the original line', () => {
    const service = italian()
    service.goTo(6) // before 4.Ng5
    expect(service.getSnapshot().isLive).toBe(false)
    play(service, 'd2d3')
    expect(sans(service)).toBe('e4 e5 Nf3 Nc6 Bc4 Nf6 d3')
    const tree = service.getTree()
    const branchPoint = tree.nodes.get(service.getSnapshot().nodeIds[5] as string)
    expect(branchPoint?.children).toHaveLength(2)
    expect(service.getSnapshot().lineKind).toBe('variation')

    // The main line (children[0]) is still the original game.
    const first = branchPoint?.children[0] as string
    service.goToNode(first)
    expect(sans(service)).toBe('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5')
    expect(service.getSnapshot().lineKind).toBe('main')
    expect(service.exportPgn('main-line')).toContain('4. Ng5')
    expect(service.exportPgn('main-line')).not.toContain('d3')
  })

  it('reuses an existing branch instead of duplicating it', () => {
    const service = italian()
    service.goTo(6)
    play(service, 'f3g5'.slice(0, 0) + 'd2d3')
    service.goTo(6)
    const before = service.getTree().nodes.size
    play(service, 'd2d3')
    expect(service.getTree().nodes.size).toBe(before)
    // Replaying the original move also reuses the main branch and returns to the main line.
    service.goTo(6)
    play(service, 'f3g5')
    expect(service.getTree().nodes.size).toBe(before)
    expect(service.getSnapshot().lineKind).toBe('main')
  })

  it('supports nested variations and switching', () => {
    const service = italian()
    service.goTo(6)
    play(service, 'd2d3', 'f8c5', 'e1g1')
    service.goTo(8) // after ...Bc5, before O-O
    play(service, 'c2c3')
    expect(sans(service)).toBe('e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3')
    const pgn = service.exportPgn('with-variations')
    expect(pgn).toContain('(4. d3 Bc5 5. O-O (5. c3))')
    expect(pgn).toMatch(/4\. Ng5/)
  })

  it('uses the exact branch history for the engine', () => {
    const service = italian()
    service.goTo(6)
    play(service, 'd2d3')
    const snapshot = service.getSnapshot()
    expect(snapshot.moves.slice(0, snapshot.cursor).map((m) => m.uci)).toEqual([
      'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3',
    ])
  })

  it('deletes user variations but never the main line', () => {
    const service = italian()
    service.goTo(6)
    play(service, 'd2d3')
    const variationNode = service.getSnapshot().nodeId
    const mainNode = (service.getTree().nodes.get(service.getSnapshot().nodeIds[5] as string)?.children[0]) as string
    expect(service.deleteBranch(mainNode).ok).toBe(false)
    expect(service.deleteBranch(variationNode).ok).toBe(true)
    expect(service.getSnapshot().hasVariations).toBe(false)
    expect(service.getSnapshot().cursor).toBe(6)
    expect(service.getTree().nodes.has(variationNode)).toBe(false)
  })

  it('keeps castling and en passant rules inside a branch', () => {
    const service = new ChessService()
    service.setAllowBranching(true)
    play(service, 'e2e4', 'a7a6', 'e4e5', 'd7d5')
    expect(service.getLegalMoves('e5').some((m) => m.san === 'exd6')).toBe(true)
    service.goTo(3) // after 2.e5, Black to move: en passant right does not exist yet
    play(service, 'f7f5')
    expect(service.getLegalMoves('e5').some((m) => m.san === 'exf6')).toBe(true)
    expect(service.getLegalMoves('e5').some((m) => m.san === 'exd6')).toBe(false)
    play(service, 'e5f6')
    expect(service.getSnapshot().moves.at(-1)?.isEnPassant).toBe(true)
  })

  it('handles promotion in a branch', () => {
    const service = new ChessService()
    service.setAllowBranching(true)
    expect(service.loadFen('8/P6k/8/8/8/8/8/K7 w - - 0 1').ok).toBe(true)
    play(service, 'a7a8q')
    service.goToStart()
    play(service, 'a7a8n')
    expect(sans(service)).toBe('a8=N')
    expect(service.getTree().nodes.get(ROOT_NODE_ID)?.children).toHaveLength(2)
  })

  it('counts repetition per branch (history is not merged)', () => {
    const service = new ChessService()
    service.setAllowBranching(true)
    play(service, 'g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1')
    expect(service.getSnapshot().status.isGameOver).toBe(false)
    play(service, 'f6g8')
    expect(service.getSnapshot().status.drawReason).toBe('threefold-repetition')
    // A branch that deviates early has no such history.
    service.goTo(2)
    play(service, 'b1c3')
    expect(service.getSnapshot().status.isGameOver).toBe(false)
  })

  it('keeps undo and redo compatible with branches', () => {
    const service = italian()
    service.goTo(6)
    play(service, 'd2d3')
    expect(service.undo().ok).toBe(true)
    expect(service.getSnapshot().hasVariations).toBe(false)
    expect(service.redo().ok).toBe(true)
    expect(sans(service)).toBe('e4 e5 Nf3 Nc6 Bc4 Nf6 d3')
    expect(service.getSnapshot().hasVariations).toBe(true)
  })

  it('navigates along the active line and back to the branch point', () => {
    const service = italian()
    service.goTo(6)
    play(service, 'd2d3', 'f8c5')
    service.goTo(6)
    expect(service.getSnapshot().fen).toContain('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3') // branch point position
    service.goToNext()
    expect(service.getSnapshot().lastMove?.san).toBe('d3')
  })
})

describe('PGN with variations (RAV)', () => {
  const rav = '[Event "Test"]\n\n1. e4 e5 2. Nf3 (2. Nc3 Nf6 (2... Nc6 3. f4) 3. f4) 2... Nc6 3. Bb5 1-0'

  it('imports nested variations and keeps the main line first', () => {
    const service = new ChessService()
    expect(service.loadPgn(rav).ok).toBe(true)
    expect(sans(service)).toBe('e4 e5 Nf3 Nc6 Bb5')
    const snapshot = service.getSnapshot()
    expect(snapshot.hasVariations).toBe(true)
    expect(snapshot.headers.Event).toBe('Test')
    const out = service.exportPgn('with-variations')
    expect(out).toContain('(2. Nc3 Nf6 (2... Nc6 3. f4) 3. f4)')
    expect(out).toContain('[Event "Test"]')
  })

  it('round-trips through export', () => {
    const first = new ChessService()
    first.loadPgn(rav)
    const second = new ChessService()
    expect(second.loadPgn(first.exportPgn('with-variations')).ok).toBe(true)
    expect(second.exportPgn('with-variations')).toBe(first.exportPgn('with-variations'))
  })

  it('rejects illegal moves inside a variation without touching the current game', () => {
    const service = new ChessService()
    play(service, 'e2e4')
    const result = service.loadPgn('1. e4 e5 (1... Ke7 2. Nf3) 2. Nf3')
    expect(result.ok).toBe(false)
    expect(sans(service)).toBe('e4')
  })

  it('preserves a custom start FEN', () => {
    const service = new ChessService()
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    expect(service.loadPgn(`[SetUp "1"]\n[FEN "${fen}"]\n\n1. e4 (1. e3) 1... Kd7 *`).ok).toBe(true)
    expect(service.getSnapshot().startFen).toBe(fen)
    expect(service.exportPgn('with-variations')).toContain(`[FEN "${fen}"]`)
  })

  it('does not claim variation support for the selected-line export', () => {
    const service = new ChessService()
    service.loadPgn(rav)
    expect(service.exportPgn()).not.toContain('(')
  })
})
