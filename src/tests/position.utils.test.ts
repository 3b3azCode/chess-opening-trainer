import { describe, expect, it } from 'vitest'
import {
  STARTING_FEN,
  findKingSquare,
  isPromotionPiece,
  isSquare,
  materialBalance,
  normalizeFen,
  parseFenFields,
  tryCreateChess,
} from '@/chess/position.utils'

describe('parseFenFields', () => {
  it('parses the starting position', () => {
    expect(parseFenFields(STARTING_FEN)).toEqual({
      placement: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR',
      turn: 'w',
      castling: 'KQkq',
      enPassant: '-',
      halfmove: 0,
      fullmove: 1,
    })
  })

  it('returns null for malformed input', () => {
    expect(parseFenFields('hello world')).toBeNull()
    expect(parseFenFields('8/8/8/8/8/8/8/8 x - - 0 1')).toBeNull()
    expect(parseFenFields('8/8/8/8/8/8/8/8 w - - a b')).toBeNull()
  })
})

describe('normalizeFen', () => {
  it('completes a 4-field FEN with halfmove and fullmove counters', () => {
    expect(normalizeFen('8/8/8/8/8/8/8/8 w - -')).toBe('8/8/8/8/8/8/8/8 w - - 0 1')
  })

  it('trims and collapses whitespace', () => {
    expect(normalizeFen('  8/8/8/8/8/8/8/8   w  -  -  0  1  ')).toBe('8/8/8/8/8/8/8/8 w - - 0 1')
  })
})

describe('materialBalance', () => {
  it('is 0 in the starting position', () => {
    expect(materialBalance(STARTING_FEN)).toBe(0)
  })

  it('counts a single extra white pawn as +1', () => {
    expect(materialBalance('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1')).toBe(1)
  })

  it('counts a missing white rook as -5', () => {
    expect(materialBalance('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 w Qkq - 0 1')).toBe(-5)
  })
})

describe('tryCreateChess', () => {
  it('accepts the starting position', () => {
    expect(tryCreateChess(STARTING_FEN).ok).toBe(true)
  })

  it('rejects empty and garbage input with INVALID_FEN', () => {
    for (const input of ['', '   ', 'garbage']) {
      const result = tryCreateChess(input)
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error.code).toBe('INVALID_FEN')
    }
  })

  it('rejects a position where the side not to move is in check', () => {
    // White rook on e1 attacks the black king on e8, but it is White's turn.
    const result = tryCreateChess('4k3/8/8/8/8/8/8/4RK2 w - - 0 1')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('INVALID_FEN')
  })
})

describe('type guards', () => {
  it('isSquare', () => {
    expect(isSquare('e4')).toBe(true)
    expect(isSquare('e9')).toBe(false)
    expect(isSquare('')).toBe(false)
  })

  it('isPromotionPiece', () => {
    expect(isPromotionPiece('q')).toBe(true)
    expect(isPromotionPiece('n')).toBe(true)
    expect(isPromotionPiece('k')).toBe(false)
    expect(isPromotionPiece(undefined)).toBe(false)
  })
})
describe('findKingSquare', () => {
  it('finds both kings in the starting position', () => {
    expect(findKingSquare(STARTING_FEN, 'w')).toBe('e1')
    expect(findKingSquare(STARTING_FEN, 'b')).toBe('e8')
  })

  it('handles empty-square runs before the king', () => {
    expect(findKingSquare('8/8/8/8/8/8/8/k6K w - - 0 1', 'w')).toBe('h1')
    expect(findKingSquare('8/8/8/8/8/8/8/k6K w - - 0 1', 'b')).toBe('a1')
  })

  it('returns null for a missing king or a malformed FEN', () => {
    expect(findKingSquare('8/8/8/8/8/8/8/4K3 w - - 0 1', 'b')).toBeNull()
    expect(findKingSquare('not a fen', 'w')).toBeNull()
  })
})
