import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { checkLines, checkmateMarks, STARTING_FEN } from '@/chess'
import { loadPuzzleSelection } from '@/puzzles/puzzles'

const PUZZLES = await loadPuzzleSelection('all')

const play = (fen: string, uci: readonly string[]): string => {
  const chess = new Chess(fen)
  for (const move of uci) chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
  return chess.fen()
}

describe('checkmateMarks', () => {
  it('is null when the position is not checkmate', () => {
    expect(checkmateMarks(STARTING_FEN)).toBeNull()
    expect(checkmateMarks('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2')).toBeNull()
    expect(checkmateMarks('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toBeNull() // stalemate
    expect(checkmateMarks('not a fen')).toBeNull()
  })

  it("marks fool's mate: only the empty square the queen covers", () => {
    const mate = checkmateMarks('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3')
    expect(mate).toEqual({ winner: 'b', winnerKing: 'e8', loserKing: 'e1', blockedSquares: ['f2'], checks: [{ from: 'h4', path: ['g3', 'f2'] }] })
  })

  it('finds a knight check with no line', () => {
    // Smothered mate: Nf7#.
    const mate = checkmateMarks('6rk/5Npp/8/8/8/8/8/6K1 b - - 0 1')
    expect(mate?.checks).toEqual([{ from: 'f7', path: [] }])
  })

  it('counts the square behind the king on the checking line (back-rank mate)', () => {
    const mate = checkmateMarks('R5k1/5ppp/8/8/8/8/8/6K1 b - - 1 1')
    expect(mate).toEqual({ winner: 'w', winnerKing: 'g1', loserKing: 'g8', blockedSquares: ['f8', 'h8'], checks: [{ from: 'a8', path: ['b8', 'c8', 'd8', 'e8', 'f8'] }] })
  })

  it('in every mate puzzle, every empty square next to the mated king is marked', () => {
    let mates = 0
    for (const puzzle of PUZZLES.filter((p) => p.themes.includes('mate'))) {
      const fen = play(puzzle.fen, puzzle.moves)
      const mate = checkmateMarks(fen)
      expect(mate, puzzle.id).not.toBeNull()
      const chess = new Chess(fen)
      const [f, r] = [mate!.loserKing.charCodeAt(0) - 97, Number(mate!.loserKing[1])]
      const empty: string[] = []
      for (let df = -1; df <= 1; df++)
        for (let dr = -1; dr <= 1; dr++) {
          const ff = f + df
          const rr = r + dr
          if ((df || dr) && ff >= 0 && ff < 8 && rr >= 1 && rr <= 8) {
            const sq = `${String.fromCharCode(97 + ff)}${rr}`
            if (chess.get(sq as never) === undefined) empty.push(sq)
          }
        }
      expect(mate!.blockedSquares, puzzle.id).toEqual(empty)
      expect(mate!.winner).toBe(puzzle.solver)
      // The line from each checker is empty squares only.
      expect(mate!.checks.length, puzzle.id).toBeGreaterThan(0)
      for (const line of mate!.checks) for (const sq of line.path) expect(chess.get(sq as never), puzzle.id).toBeUndefined()
      mates++
    }
    // 158 Italian Game and 139 Caro-Kann mate puzzles.
    expect(mates).toBe(297)
  })
})

describe('checkLines', () => {
  it('is null when nobody is in check', () => {
    expect(checkLines(STARTING_FEN)).toBeNull()
  })

  it('gives the checking line of a plain check', () => {
    // 1. e4 f6 2. Qh5+
    expect(checkLines('rnbqkbnr/ppppp1pp/5p2/7Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2')).toEqual({
      king: 'e8',
      checks: [{ from: 'h5', path: ['g6', 'f7'] }],
    })
  })

  it('agrees with checkmateMarks on a mate', () => {
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'
    expect(checkLines(fen)?.checks).toEqual(checkmateMarks(fen)?.checks)
  })
})
