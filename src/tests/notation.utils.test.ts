import { describe, expect, it } from 'vitest'
import type { ChessResult } from '@/chess/chess.types'
import { parseUci, sanToUci, toUci, uciToSan } from '@/chess/notation.utils'
import { STARTING_FEN } from '@/chess/position.utils'

const CASTLING_WHITE = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
const CASTLING_BLACK = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'
const PROMOTION = '7k/4P3/8/8/8/8/8/K7 w - - 0 1'
const AFTER_E4_D5 = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
const FOOLS_MATE_PENDING = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2'

function unwrap<T>(result: ChessResult<T>): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return result.value
}

function errorCode<T>(result: ChessResult<T>): string {
  return result.ok ? 'OK' : result.error.code
}

describe('toUci / parseUci', () => {
  it('builds UCI strings', () => {
    expect(toUci('e2', 'e4')).toBe('e2e4')
    expect(toUci('e7', 'e8', 'q')).toBe('e7e8q')
  })

  it('parses normal and promotion moves', () => {
    expect(unwrap(parseUci('e2e4'))).toEqual({ from: 'e2', to: 'e4' })
    expect(unwrap(parseUci('e7e8q'))).toEqual({ from: 'e7', to: 'e8', promotion: 'q' })
  })

  it('rejects malformed UCI', () => {
    for (const input of ['', 'e2', 'e2e9', 'e7e8k', 'z1a1', 'e2e4e5']) {
      expect(errorCode(parseUci(input))).toBe('INVALID_NOTATION')
    }
  })
})

describe('sanToUci', () => {
  it('converts normal moves', () => {
    expect(unwrap(sanToUci(STARTING_FEN, 'e4'))).toBe('e2e4')
    expect(unwrap(sanToUci(STARTING_FEN, 'Nf3'))).toBe('g1f3')
  })

  it('converts castling', () => {
    expect(unwrap(sanToUci(CASTLING_WHITE, 'O-O'))).toBe('e1g1')
    expect(unwrap(sanToUci(CASTLING_WHITE, 'O-O-O'))).toBe('e1c1')
    expect(unwrap(sanToUci(CASTLING_BLACK, 'O-O'))).toBe('e8g8')
  })

  it('converts captures', () => {
    expect(unwrap(sanToUci(AFTER_E4_D5, 'exd5'))).toBe('e4d5')
  })

  it('converts promotions, including underpromotion', () => {
    expect(unwrap(sanToUci(PROMOTION, 'e8=Q+'))).toBe('e7e8q')
    expect(unwrap(sanToUci(PROMOTION, 'e8=N'))).toBe('e7e8n')
  })

  it('converts a checkmating move', () => {
    expect(unwrap(sanToUci(FOOLS_MATE_PENDING, 'Qh4#'))).toBe('d8h4')
  })

  it('rejects illegal or malformed SAN', () => {
    expect(errorCode(sanToUci(STARTING_FEN, 'Qh5'))).toBe('INVALID_NOTATION')
    expect(errorCode(sanToUci(STARTING_FEN, 'Zz9'))).toBe('INVALID_NOTATION')
  })

  it('passes FEN errors through', () => {
    expect(errorCode(sanToUci('not a fen', 'e4'))).toBe('INVALID_FEN')
  })
})

describe('uciToSan', () => {
  it('converts normal moves and captures', () => {
    expect(unwrap(uciToSan(STARTING_FEN, 'e2e4'))).toBe('e4')
    expect(unwrap(uciToSan(AFTER_E4_D5, 'e4d5'))).toBe('exd5')
  })

  it('converts castling', () => {
    expect(unwrap(uciToSan(CASTLING_WHITE, 'e1g1'))).toBe('O-O')
    expect(unwrap(uciToSan(CASTLING_WHITE, 'e1c1'))).toBe('O-O-O')
  })

  it('converts promotions with check', () => {
    expect(unwrap(uciToSan(PROMOTION, 'e7e8q'))).toBe('e8=Q+')
    expect(unwrap(uciToSan(PROMOTION, 'e7e8n'))).toBe('e8=N')
  })

  it('converts a checkmating move', () => {
    expect(unwrap(uciToSan(FOOLS_MATE_PENDING, 'd8h4'))).toBe('Qh4#')
  })

  it('rejects illegal or malformed UCI', () => {
    expect(errorCode(uciToSan(STARTING_FEN, 'e2e5'))).toBe('INVALID_NOTATION')
    expect(errorCode(uciToSan(STARTING_FEN, 'nonsense'))).toBe('INVALID_NOTATION')
  })
})