import { describe, expect, it } from 'vitest'
import { parseUciLine } from '@/engine/uci.parser'

describe('parseUciLine: handshake', () => {
  it('parses engine identification', () => {
    expect(parseUciLine('id name Stockfish 19 WASM Multithreaded')).toEqual({
      type: 'id',
      field: 'name',
      value: 'Stockfish 19 WASM Multithreaded',
    })
    expect(parseUciLine('id author the Stockfish developers (see AUTHORS file)')).toEqual({
      type: 'id',
      field: 'author',
      value: 'the Stockfish developers (see AUTHORS file)',
    })
  })

  it('parses spin, check, button and string options (names with spaces included)', () => {
    expect(parseUciLine('option name Threads type spin default 1 min 1 max 32')).toEqual({
      type: 'option',
      option: { name: 'Threads', type: 'spin', default: '1', min: 1, max: 32 },
    })
    expect(parseUciLine('option name Skill Level type spin default 20 min 0 max 20')).toEqual({
      type: 'option',
      option: { name: 'Skill Level', type: 'spin', default: '20', min: 0, max: 20 },
    })
    expect(parseUciLine('option name UCI_LimitStrength type check default false')).toEqual({
      type: 'option',
      option: { name: 'UCI_LimitStrength', type: 'check', default: 'false' },
    })
    expect(parseUciLine('option name Clear Hash type button')).toEqual({
      type: 'option',
      option: { name: 'Clear Hash', type: 'button' },
    })
    expect(parseUciLine('option name EvalFile type string default nn-1a298aa575a0.nnue')).toEqual({
      type: 'option',
      option: { name: 'EvalFile', type: 'string', default: 'nn-1a298aa575a0.nnue' },
    })
  })

  it('parses combo options with vars', () => {
    expect(parseUciLine('option name Style type combo default Normal var Solid var Normal var Risky')).toEqual({
      type: 'option',
      option: { name: 'Style', type: 'combo', default: 'Normal', vars: ['Solid', 'Normal', 'Risky'] },
    })
  })

  it('recognizes uciok and readyok', () => {
    expect(parseUciLine('uciok')).toEqual({ type: 'uciok' })
    expect(parseUciLine('readyok ')).toEqual({ type: 'readyok' })
  })
})

describe('parseUciLine: info', () => {
  it('parses a full info line from Stockfish 19', () => {
    const line =
      'info depth 16 seldepth 23 multipv 1 score cp 34 nodes 474729 nps 821330 hashfull 37 time 578 pv e2e4 e7e5 b1c3'
    expect(parseUciLine(line)).toEqual({
      type: 'info',
      info: {
        depth: 16,
        seldepth: 23,
        multipv: 1,
        score: { kind: 'cp', value: 34 },
        nodes: 474729,
        nps: 821330,
        hashfull: 37,
        time: 578,
        pv: ['e2e4', 'e7e5', 'b1c3'],
      },
    })
  })

  it('parses negative centipawn and mate scores', () => {
    expect(parseUciLine('info depth 5 score cp -120 pv d7d5')).toMatchObject({
      info: { score: { kind: 'cp', value: -120 } },
    })
    expect(parseUciLine('info depth 9 score mate 3 pv h5f7')).toMatchObject({
      info: { score: { kind: 'mate', value: 3 } },
    })
    expect(parseUciLine('info depth 9 score mate -2 pv g8h8')).toMatchObject({
      info: { score: { kind: 'mate', value: -2 } },
    })
    expect(parseUciLine('info depth 0 score mate 0')).toEqual({
      type: 'info',
      info: { depth: 0, score: { kind: 'mate', value: 0 } },
    })
  })

  it('parses MultiPV indices and lower/upper bounds', () => {
    expect(parseUciLine('info depth 12 multipv 3 score cp 15 lowerbound nodes 10 pv g1f3')).toMatchObject({
      info: { multipv: 3, score: { kind: 'cp', value: 15, bound: 'lower' }, nodes: 10, pv: ['g1f3'] },
    })
    expect(parseUciLine('info depth 12 score cp -40 upperbound pv e7e5')).toMatchObject({
      info: { score: { kind: 'cp', value: -40, bound: 'upper' } },
    })
  })

  it('keeps promotions in the PV and stops the PV at the first malformed token', () => {
    expect(parseUciLine('info depth 3 score cp 900 pv a7a8q b8a8 junk e2e4')).toMatchObject({
      info: { pv: ['a7a8q', 'b8a8'] },
    })
  })

  it('handles lines with missing optional values', () => {
    expect(parseUciLine('info depth 20 currmove e2e4 currmovenumber 1')).toEqual({
      type: 'info',
      info: { depth: 20, currmove: 'e2e4', currmovenumber: 1 },
    })
    expect(parseUciLine('info nodes 5000 nps 100000 time 50')).toEqual({
      type: 'info',
      info: { nodes: 5000, nps: 100000, time: 50 },
    })
  })

  it('drops malformed numbers instead of guessing', () => {
    expect(parseUciLine('info depth x12 score cp abc pv e2e4')).toEqual({
      type: 'info',
      info: { pv: ['e2e4'] },
    })
    expect(parseUciLine('info depth 7 score')).toEqual({ type: 'info', info: { depth: 7 } })
  })

  it('treats info strings as text, never as numbers', () => {
    expect(
      parseUciLine('info string Network replica 1: Local memory. Shared memory not supported by the OS.'),
    ).toEqual({
      type: 'info-string',
      text: 'Network replica 1: Local memory. Shared memory not supported by the OS.',
    })
    expect(parseUciLine('info depth 3 string score cp 999')).toEqual({ type: 'info', info: { depth: 3 } })
  })
})

describe('parseUciLine: bestmove and others', () => {
  it('parses bestmove with and without ponder', () => {
    expect(parseUciLine('bestmove e2e4 ponder e7e5')).toEqual({ type: 'bestmove', move: 'e2e4', ponder: 'e7e5' })
    expect(parseUciLine('bestmove g1f3')).toEqual({ type: 'bestmove', move: 'g1f3', ponder: null })
    expect(parseUciLine('bestmove e7e8q')).toEqual({ type: 'bestmove', move: 'e7e8q', ponder: null })
  })

  it('maps "no legal move" answers to a null move', () => {
    expect(parseUciLine('bestmove (none)')).toEqual({ type: 'bestmove', move: null, ponder: null })
    expect(parseUciLine('bestmove 0000')).toEqual({ type: 'bestmove', move: null, ponder: null })
  })

  it('returns unknown for banners, empty lines and malformed messages', () => {
    const banner = 'Stockfish 19 WASM Multithreaded by the Stockfish developers (see AUTHORS file)'
    expect(parseUciLine(banner)).toEqual({ type: 'unknown', raw: banner })
    expect(parseUciLine('')).toEqual({ type: 'unknown', raw: '' })
    expect(parseUciLine('bestmove xyz')).toEqual({ type: 'unknown', raw: 'bestmove xyz' })
    expect(parseUciLine('option name Broken type nonsense')).toEqual({
      type: 'unknown',
      raw: 'option name Broken type nonsense',
    })
  })
})
