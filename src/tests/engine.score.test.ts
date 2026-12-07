import { describe, expect, it } from 'vitest'
import { describeScore, formatScore, formatScoreShort, toWhiteScore, whiteShare } from '@/engine/score'
import { clampToOption, depthFor, DEFAULT_ENGINE_CONFIG, resolveThreads } from '@/engine/engine.config'
import { detectCapabilities, engineBuild, planBuilds } from '@/engine/engine.assets'
import { goCommand, positionCommand, positionKey } from '@/engine/engine.service'
import { STARTING_FEN, uciLineToSan } from '@/chess'

describe('evaluation perspective', () => {
  it('keeps White-to-move centipawns and negates Black-to-move centipawns', () => {
    expect(toWhiteScore({ kind: 'cp', value: 50 }, 'w')).toEqual({ kind: 'cp', cp: 50 })
    expect(toWhiteScore({ kind: 'cp', value: 50 }, 'b')).toEqual({ kind: 'cp', cp: -50 })
    expect(toWhiteScore({ kind: 'cp', value: -80 }, 'b')).toEqual({ kind: 'cp', cp: 80 })
    expect(toWhiteScore({ kind: 'cp', value: 0 }, 'b')).toEqual({ kind: 'cp', cp: 0 })
  })

  it('normalizes mate signs to a winner', () => {
    expect(toWhiteScore({ kind: 'mate', value: 3 }, 'w')).toEqual({ kind: 'mate', moves: 3, winner: 'w' })
    expect(toWhiteScore({ kind: 'mate', value: 3 }, 'b')).toEqual({ kind: 'mate', moves: 3, winner: 'b' })
    expect(toWhiteScore({ kind: 'mate', value: -2 }, 'w')).toEqual({ kind: 'mate', moves: 2, winner: 'b' })
    expect(toWhiteScore({ kind: 'mate', value: -2 }, 'b')).toEqual({ kind: 'mate', moves: 2, winner: 'w' })
    // mate 0: the side to move is checkmated.
    expect(toWhiteScore({ kind: 'mate', value: 0 }, 'w')).toEqual({ kind: 'mate', moves: 0, winner: 'b' })
    expect(toWhiteScore({ kind: 'mate', value: 0 }, 'b')).toEqual({ kind: 'mate', moves: 0, winner: 'w' })
  })

  it('flips bounds together with the sign', () => {
    expect(toWhiteScore({ kind: 'cp', value: 30, bound: 'lower' }, 'b')).toEqual({ kind: 'cp', cp: -30, bound: 'upper' })
    expect(toWhiteScore({ kind: 'cp', value: 30, bound: 'lower' }, 'w')).toEqual({ kind: 'cp', cp: 30, bound: 'lower' })
  })

  it('formats scores from White perspective', () => {
    expect(formatScore({ kind: 'cp', cp: 34 })).toBe('+0.34')
    expect(formatScore({ kind: 'cp', cp: -120 })).toBe('-1.20')
    expect(formatScore({ kind: 'cp', cp: 0 })).toBe('0.00')
    expect(formatScore({ kind: 'mate', moves: 3, winner: 'w' })).toBe('M3')
    expect(formatScore({ kind: 'mate', moves: 3, winner: 'b' })).toBe('-M3')
    expect(formatScore({ kind: 'mate', moves: 0, winner: 'b' })).toBe('0-1')
    expect(formatScoreShort({ kind: 'cp', cp: -34 })).toBe('0.3')
    expect(formatScoreShort({ kind: 'cp', cp: 1530 })).toBe('15')
    expect(formatScoreShort({ kind: 'mate', moves: 5, winner: 'b' })).toBe('M5')
    expect(describeScore({ kind: 'cp', cp: -250 })).toBe('Black is better by 2.50 pawns')
    expect(describeScore({ kind: 'cp', cp: 2 })).toBe('Equal position (0.00)')
    expect(describeScore({ kind: 'mate', moves: 2, winner: 'w' })).toBe('White mates in 2')
  })
})

describe('evaluation bar mapping', () => {
  it('is 50 % for an equal score and symmetric', () => {
    expect(whiteShare({ kind: 'cp', cp: 0 })).toBe(0.5)
    expect(whiteShare({ kind: 'cp', cp: 200 }) + whiteShare({ kind: 'cp', cp: -200 })).toBeCloseTo(1)
  })

  it('is monotonic and bounded to 5..95 % for centipawns', () => {
    const shares = [-5000, -800, -100, 0, 100, 800, 5000].map((cp) => whiteShare({ kind: 'cp', cp }))
    for (let i = 1; i < shares.length; i += 1) expect(shares[i]).toBeGreaterThan(shares[i - 1] ?? 0)
    expect(Math.min(...shares)).toBeGreaterThanOrEqual(0.05)
    expect(Math.max(...shares)).toBeLessThanOrEqual(0.95)
  })

  it('fills the whole bar only for forced mates', () => {
    expect(whiteShare({ kind: 'mate', moves: 4, winner: 'w' })).toBe(1)
    expect(whiteShare({ kind: 'mate', moves: 4, winner: 'b' })).toBe(0)
  })
})

describe('engine configuration', () => {
  it('uses the documented defaults', () => {
    expect(DEFAULT_ENGINE_CONFIG).toMatchObject({ threads: 8, hashMb: 128, multiPv: 3, standardDepth: 16, deepDepth: 22 })
    expect(depthFor(DEFAULT_ENGINE_CONFIG)).toBe(16)
    expect(depthFor({ ...DEFAULT_ENGINE_CONFIG, mode: 'deep' })).toBe(22)
    expect(depthFor({ ...DEFAULT_ENGINE_CONFIG, deepDepth: 99, mode: 'deep' })).toBe(30)
  })

  it('never requests more than half the cores, the app cap, or >1 for single-threaded builds', () => {
    expect(resolveThreads(2, 12, true)).toBe(2)
    expect(resolveThreads(16, 12, true)).toBe(6) // half of 12 logical cores
    expect(resolveThreads(16, 32, true)).toBe(8) // app cap
    expect(resolveThreads(4, 2, true)).toBe(1)
    expect(resolveThreads(2, undefined, true)).toBe(1)
    expect(resolveThreads(2, 12, false)).toBe(1)
  })

  it('clamps to both app limits and the engine-advertised range', () => {
    expect(clampToOption(64, 16, 256, { name: 'Hash', type: 'spin', min: 1, max: 33554432 })).toBe(64)
    expect(clampToOption(3, 1, 5, { name: 'MultiPV', type: 'spin', min: 1, max: 2 })).toBe(2)
    expect(clampToOption(1000, 16, 256, undefined)).toBe(256)
  })
})

describe('engine builds', () => {
  it('builds local asset URLs for full-strength builds only', () => {
    const mt = engineBuild('stockfish-19-full-mt', 'http://localhost:5173', '/')
    expect(mt.scriptUrl).toBe('http://localhost:5173/engine/stockfish/stockfish-19.js')
    expect(mt.wasmUrl).toBe('http://localhost:5173/engine/stockfish/stockfish-19.wasm')
    expect(mt.threaded).toBe(true)
    const st = engineBuild('stockfish-19-full-st', 'http://localhost:4173', '/app/')
    expect(st.scriptUrl).toBe('http://localhost:4173/app/engine/stockfish/stockfish-19-single.js')
    expect(st.threaded).toBe(false)
    expect(`${mt.scriptUrl}${st.scriptUrl}`).not.toMatch(/lite|asm/)
  })

  it('tries multi-threaded first when isolated, single-threaded with a reason otherwise', () => {
    expect(planBuilds({ webAssembly: true, workers: true, sharedArrayBuffer: true, crossOriginIsolated: true })).toEqual({
      ok: true,
      builds: ['stockfish-19-full-mt', 'stockfish-19-full-st'],
      reason: null,
    })
    const plan = planBuilds({ webAssembly: true, workers: true, sharedArrayBuffer: false, crossOriginIsolated: false })
    expect(plan).toMatchObject({ ok: true, builds: ['stockfish-19-full-st'] })
    expect(plan.ok && plan.reason).toMatch(/cross-origin isolated/)
    expect(planBuilds({ webAssembly: false, workers: true, sharedArrayBuffer: true, crossOriginIsolated: true }).ok).toBe(false)
  })

  it('detects capabilities from a scope', () => {
    const caps = detectCapabilities({ WebAssembly: {}, Worker: function W() {}, crossOriginIsolated: false } as unknown as typeof globalThis)
    expect(caps).toEqual({ webAssembly: true, workers: true, sharedArrayBuffer: false, crossOriginIsolated: false })
  })
})

describe('UCI commands', () => {
  it('uses startpos plus the real move history for the standard start', () => {
    expect(positionCommand({ startFen: STARTING_FEN, moves: [] })).toBe('position startpos')
    expect(positionCommand({ startFen: STARTING_FEN, moves: ['e2e4', 'e7e5'] })).toBe('position startpos moves e2e4 e7e5')
  })

  it('uses the custom start FEN plus moves otherwise', () => {
    const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'
    expect(positionCommand({ startFen: fen, moves: ['e2e4'] })).toBe(`position fen ${fen} moves e2e4`)
  })

  it('builds go commands and position keys', () => {
    const position = { startFen: STARTING_FEN, moves: ['e2e4'], fen: 'x', legalMoveCount: 20 }
    expect(goCommand({ position, limits: { depth: 16 }, multiPv: 3 })).toBe('go depth 16')
    expect(goCommand({ position, limits: { depth: 22, movetime: 5000 }, multiPv: 3 })).toBe('go depth 22 movetime 5000')
    expect(positionKey(position)).toBe(`${STARTING_FEN}|e2e4`)
  })
})

describe('principal variation conversion', () => {
  it('converts a legal PV to SAN on a temporary board', () => {
    expect(uciLineToSan(STARTING_FEN, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'])).toEqual({
      san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
      uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'],
      complete: true,
    })
  })

  it('handles castling, promotion and mate notation', () => {
    const castling = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1'
    expect(uciLineToSan(castling, ['e1g1', 'e8c8']).san).toEqual(['O-O', 'O-O-O'])
    expect(uciLineToSan('8/P7/8/8/8/8/8/k6K w - - 0 1', ['a7a8q']).san).toEqual(['a8=Q+'])
    expect(uciLineToSan('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', ['a1a8']).san).toEqual(['Ra8#'])
  })

  it('stops at the first illegal or malformed move and reports it', () => {
    expect(uciLineToSan(STARTING_FEN, ['e2e4', 'e2e4', 'g1f3'])).toEqual({ san: ['e4'], uci: ['e2e4'], complete: false })
    expect(uciLineToSan(STARTING_FEN, ['zz'])).toEqual({ san: [], uci: [], complete: false })
    expect(uciLineToSan('not a fen', ['e2e4']).complete).toBe(false)
  })
})
