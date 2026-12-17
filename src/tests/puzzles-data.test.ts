import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import caroKann from '@/puzzles/data/caro-kann.json'
import italianGame from '@/puzzles/data/italian-game.json'
import { loadPuzzles, PUZZLE_OPENINGS } from '@/puzzles/puzzles'
import { puzzlesAr } from '@/i18n/puzzles.ar'
import { puzzlesEn } from '@/i18n/puzzles.en'

type Row = [id: string, fen: string, moves: string, rating: number, themes: string, tag: string]

/** Opening id -> its file and the Lichess family tag its puzzles must carry. */
const FILES = {
  'italian-game': { data: italianGame, family: 'Italian_Game' },
  'caro-kann': { data: caroKann, family: 'Caro-Kann_Defense' },
}

it('registers every puzzle file, each loaded on its own', async () => {
  expect(PUZZLE_OPENINGS).toEqual(Object.keys(FILES))
  for (const [openingId, { data }] of Object.entries(FILES)) {
    const loaded = await loadPuzzles(openingId)
    expect(loaded).toHaveLength(data.puzzles.length)
    expect(loaded.every((puzzle) => puzzle.openingId === openingId)).toBe(true)
    // Served from memory the second time.
    expect(await loadPuzzles(openingId)).toBe(loaded)
  }
  expect(await loadPuzzles('no-such-opening')).toEqual([])
})

it('names every puzzle opening in English and Arabic', () => {
  for (const id of ['all', ...PUZZLE_OPENINGS]) {
    expect(puzzlesEn.openings[id], id).toBeTruthy()
    expect((puzzlesAr.openings as Record<string, string>)[id], id).toMatch(/[\u0600-\u06FF]/)
  }
})

it('has no puzzle in two files', () => {
  const ids = Object.values(FILES).flatMap(({ data }) => (data.puzzles as Row[]).map((p) => p[0]))
  expect(new Set(ids).size).toBe(ids.length)
})

for (const [openingId, { data, family }] of Object.entries(FILES)) {
  const puzzles = data.puzzles as Row[]

  describe(`${openingId} puzzle data (Lichess, CC0)`, () => {
    it('names its source and licence', () => {
      expect(data.source.license).toBe('CC0-1.0')
      expect(data.source.url).toBe('https://database.lichess.org/#puzzles')
      expect(data.count).toBe(puzzles.length)
      expect(puzzles.length).toBeGreaterThan(0)
    })

    it(`has unique ids, ${family} tags and ratings in range`, () => {
      expect(new Set(puzzles.map((p) => p[0])).size).toBe(puzzles.length)
      for (const [, , , rating, , tag] of puzzles) {
        expect(tag === family || tag.startsWith(`${family}_`)).toBe(true)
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
}
