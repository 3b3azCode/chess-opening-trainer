import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import data from '@/puzzles/data/italian-game.json'

type Row = [id: string, fen: string, moves: string, rating: number, themes: string, tag: string]
const puzzles = data.puzzles as Row[]

describe('Italian Game puzzle data (Lichess, CC0)', () => {
  it('names its source and licence', () => {
    expect(data.source.license).toBe('CC0-1.0')
    expect(data.source.url).toBe('https://database.lichess.org/#puzzles')
    expect(data.count).toBe(puzzles.length)
  })

  it('has unique ids, Italian Game tags and ratings in range', () => {
    expect(new Set(puzzles.map((p) => p[0])).size).toBe(puzzles.length)
    for (const [, , , rating, , tag] of puzzles) {
      expect(tag.startsWith('Italian_Game')).toBe(true)
      expect(rating).toBeGreaterThanOrEqual(600)
      expect(rating).toBeLessThan(2600)
    }
  })

  it('replays every puzzle with legal moves, ending on the solver', () => {
    for (const [id, fen, moves] of puzzles) {
      const list = moves.split(' ')
      expect(list.length % 2, id).toBe(0)
      const chess = new Chess(fen)
      const solver = chess.turn() === 'w' ? 'b' : 'w'
      list.forEach((uci, i) => {
        const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
        // Odd plies after the opponent's first move belong to the solver.
        expect(move.color, `${id} ply ${i}`).toBe(i % 2 === 1 ? solver : solver === 'w' ? 'b' : 'w')
      })
    }
  })
})
