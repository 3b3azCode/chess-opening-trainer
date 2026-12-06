import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { moveLabel, parseLine } from '@/openings/line.parser'
import { keyToFen, openingPositionKey, requireOpeningPositionKey } from '@/openings/position-key'

const STANDARD = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

function fenAfter(...san: string[]): string {
  const chess = new Chess()
  for (const move of san) chess.move(move)
  return chess.fen()
}

describe('openingPositionKey', () => {
  it('ignores the halfmove and fullmove counters', () => {
    const a = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'
    const b = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 17'
    expect(openingPositionKey(a)).toBe(openingPositionKey(b))
    expect(openingPositionKey(a)).toBe('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -')
  })

  it('gives transposed move orders the same key', () => {
    expect(openingPositionKey(fenAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4'))).toBe(
      openingPositionKey(fenAfter('e4', 'e5', 'Bc4', 'Nc6', 'Nf3')),
    )
  })

  it('distinguishes side to move and castling rights', () => {
    const base = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R'
    expect(openingPositionKey(`${base} b KQkq - 0 1`)).not.toBe(openingPositionKey(`${base} w KQkq - 0 1`))
    expect(openingPositionKey(`${base} b KQkq - 0 1`)).not.toBe(openingPositionKey(`${base} b Kkq - 0 1`))
  })

  it('drops an en passant square when no en passant capture is legal', () => {
    const withSquare = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'
    const without = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    expect(openingPositionKey(withSquare)).toBe(openingPositionKey(without))
  })

  it('keeps the en passant square when the capture is legal', () => {
    const fen = fenAfter('e4', 'a6', 'e5', 'd5')
    expect(openingPositionKey(fen)?.endsWith(' d6')).toBe(true)
  })

  it('rejects invalid FEN', () => {
    expect(openingPositionKey('not a fen')).toBeNull()
    expect(() => requireOpeningPositionKey('not a fen')).toThrow()
  })

  it('converts a key back to a loadable FEN', () => {
    const key = requireOpeningPositionKey(STANDARD)
    expect(keyToFen(key)).toBe(STANDARD)
  })
})

describe('parseLine', () => {
  it('parses numbered SAN into plies with labels, UCI and FENs', () => {
    const result = parseLine(STANDARD, '1.e4 e5 2.Nf3 Nc6 3.Bc4')
    expect(result.ok).toBe(true)
    expect(result.plies.map((ply) => ply.label)).toEqual(['1.e4', '1...e5', '2.Nf3', '2...Nc6', '3.Bc4'])
    expect(result.plies[4]?.uci).toBe('f1c4')
    expect(result.plies[4]?.fenAfter).toBe(fenAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4'))
  })

  it('rejects illegal moves, non-canonical SAN and wrong move numbers', () => {
    expect(parseLine(STANDARD, '1.e4 e5 2.Ke3').ok).toBe(false)
    // chess.js SAN for the knight move is "Nf3", not "Ngf3".
    expect(parseLine(STANDARD, '1.e4 e5 2.Ngf3').ok).toBe(false)
    expect(parseLine(STANDARD, '1.e4 e5 3.Nf3').ok).toBe(false)
    expect(parseLine(STANDARD, '1.e4 1.e5').ok).toBe(false)
  })

  it('accepts a Black-first move number', () => {
    const fen = fenAfter('e4')
    const result = parseLine(fen, '1...e5 2.Nf3')
    expect(result.ok).toBe(true)
    expect(result.plies[0]?.label).toBe('1...e5')
  })

  it('formats move labels', () => {
    expect(moveLabel(4, 'w', 'c3')).toBe('4.c3')
    expect(moveLabel(4, 'b', 'Nf6')).toBe('4...Nf6')
  })
})
