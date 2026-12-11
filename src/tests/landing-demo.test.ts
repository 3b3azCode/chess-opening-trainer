/** Landing demo boards: frames are real chess (chess.js) and the hero line is real repertoire. */
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { buildFrames, moveLabel, squareXY } from '@/features/landing/demo/demo-line'
import { HERO_LINE } from '@/features/landing/demo/lines'
import { en } from '@/i18n/messages.en'
import { ar } from '@/i18n/messages.ar'
import { getRepertoire } from '@/openings/repertoire.registry'

const at = (frame: ReturnType<typeof buildFrames>[number], square: string) => frame.pieces.find((piece) => piece.square === square)

describe('buildFrames', () => {
  it('replays a line with one frame per ply and stable piece ids', () => {
    const frames = buildFrames(['e4', 'e5', 'Nf3'])
    expect(frames).toHaveLength(4)
    expect(frames[0]!.pieces).toHaveLength(32)
    expect(at(frames[1]!, 'e4')).toMatchObject({ id: 'e2', code: 'wP' })
    expect(at(frames[3]!, 'f3')).toMatchObject({ id: 'g1', code: 'wN' })
    expect(frames[3]!.move).toEqual({ from: 'g1', to: 'f3', san: 'Nf3' })
  })

  it('agrees with chess.js on every square after captures, castling both ways, en passant and promotion', () => {
    const lines = [
      ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'Bf5', 'Bc4', 'e6', 'O-O', 'Nc6', 'Be3', 'O-O-O'],
      ['e4', 'a6', 'e5', 'd5', 'exd6', 'c5', 'dxe7', 'Kd7', 'exf8=N+'],
    ]
    for (const line of lines) {
      const frames = buildFrames(line)
      const chess = new Chess()
      line.forEach((san, index) => {
        chess.move(san)
        const expected = chess.board().flat().filter((cell) => cell !== null).map((cell) => `${cell.square}:${cell.color}${cell.type.toUpperCase()}`).sort()
        const actual = frames[index + 1]!.pieces.map((piece) => `${piece.square}:${piece.code}`).sort()
        expect(actual).toEqual(expected)
        expect(new Set(frames[index + 1]!.pieces.map((piece) => piece.id)).size).toBe(frames[index + 1]!.pieces.length)
      })
    }
  })

  it('keeps the id of a promoted pawn and rejects illegal lines', () => {
    const frames = buildFrames(['e4', 'a6', 'e5', 'd5', 'exd6', 'c5', 'dxe7', 'Kd7', 'exf8=N+'])
    expect(at(frames.at(-1)!, 'f8')).toMatchObject({ id: 'e2', code: 'wN' })
    expect(() => buildFrames(['e5'])).toThrow()
  })

  it('maps squares from White\'s side and labels moves', () => {
    expect(squareXY('a8')).toEqual([0, 0])
    expect(squareXY('h1')).toEqual([7, 7])
    expect(moveLabel(1, 'e4')).toBe('1. e4')
    expect(moveLabel(6, 'Bc5')).toBe('3… Bc5')
  })
})

describe('hero line', () => {
  it('is a line of the built-in Italian Game repertoire', () => {
    const repertoire = getRepertoire('italian-game')!
    const chess = new Chess()
    const path = HERO_LINE.map((san) => {
      const move = chess.move(san)
      return move.from + move.to + (move.promotion ?? '')
    })
    expect(repertoire.findLineForPath(path)).not.toBeNull()
  })

  it('has one coach note per frame in every language', () => {
    expect(en.landing.hero.demo.notes).toHaveLength(HERO_LINE.length + 1)
    expect(ar.landing.hero.demo.notes).toHaveLength(HERO_LINE.length + 1)
  })
})
