import { describe, expect, it } from 'vitest'
import { soundForMove, soundForTransition } from '@/audio/move-sounds'
import { playSound } from '@/audio/synth'
import { renderSound } from '@/audio/wood'
import { ChessService } from '@/chess'
import type { GameSnapshot, Square } from '@/chess'

function play(service: ChessService, from: Square, to: Square): GameSnapshot {
  const result = service.move({ from, to })
  if (!result.ok) throw new Error(`${from}${to}: ${result.error.code}`)
  return result.value
}

describe('soundForMove', () => {
  it('distinguishes move, capture, castle, check, promotion, checkmate and other game ends', () => {
    const s = new ChessService()
    const start = s.getSnapshot()
    const e4 = play(s, 'e2', 'e4')
    expect(soundForMove(e4.lastMove!)).toBe('move')
    expect(soundForTransition(start, e4)).toBe('move')

    play(s, 'd7', 'd5')
    const capture = play(s, 'e4', 'd5')
    expect(soundForMove(capture.lastMove!)).toBe('capture')

    const castle = new ChessService()
    castle.loadFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    expect(soundForMove(play(castle, 'e1', 'g1').lastMove!)).toBe('castle')

    const check = new ChessService()
    check.loadFen('4k3/8/8/8/8/8/8/R3K3 w - - 0 1')
    expect(soundForMove(play(check, 'a1', 'a8').lastMove!)).toBe('check')

    const mate = new ChessService()
    mate.loadFen('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')
    expect(soundForMove(play(mate, 'a1', 'a8').lastMove!)).toBe('checkmate')

    // Stalemate: the game is over without a mate.
    const stalemate = new ChessService()
    stalemate.loadFen('7k/8/6Q1/8/8/8/8/K7 w - - 0 1')
    expect(soundForMove(play(stalemate, 'g6', 'f7').lastMove!)).toBe('game-over')

    const promotion = new ChessService()
    promotion.loadFen('8/P6k/8/8/8/8/7p/K7 w - - 0 1')
    const promoted = promotion.move({ from: 'a7', to: 'a8', promotion: 'n' })
    if (!promoted.ok) throw new Error('promotion')
    expect(soundForMove(promoted.value.lastMove!)).toBe('promotion')

    // A promotion that gives check: the check wins.
    const promoteCheck = new ChessService()
    promoteCheck.loadFen('7k/P7/8/8/8/8/8/K7 w - - 0 1')
    const checking = promoteCheck.move({ from: 'a7', to: 'a8', promotion: 'q' })
    if (!checking.ok) throw new Error('promotion check')
    expect(soundForMove(checking.value.lastMove!)).toBe('check')
  })
})

describe('soundForTransition', () => {
  it('plays on one-ply navigation and undo, stays silent on jumps and no-ops', () => {
    const s = new ChessService()
    const start = s.getSnapshot()
    play(s, 'e2', 'e4')
    play(s, 'e7', 'e5')
    const live = play(s, 'g1', 'f3')

    const back = s.goToPrevious()
    expect(soundForTransition(live, back)).toBe('move')

    const forward = s.goToNext()
    expect(soundForTransition(back, forward)).toBe('move')

    const first = s.goToStart()
    expect(soundForTransition(forward, first)).toBeNull()
    expect(soundForTransition(start, s.restart())).toBeNull()
    expect(soundForTransition(live, live)).toBeNull()

    const undo = new ChessService()
    play(undo, 'e2', 'e4')
    const before = play(undo, 'e7', 'e5')
    const undone = undo.undo()
    if (!undone.ok) throw new Error('undo')
    expect(soundForTransition(before, undone.value)).toBe('move')
  })
})

describe('renderSound', () => {
  it.each(['move', 'capture', 'castle', 'check', 'game-end'] as const)('%s is clean: no clipping, starts and ends in silence', (name) => {
    const samples = renderSound(name, 48000)
    const peak = samples.reduce((top, value) => Math.max(top, Math.abs(value)), 0)
    expect(peak).toBeGreaterThan(0.6)
    expect(peak).toBeLessThanOrEqual(0.9)
    expect(samples[0]).toBeCloseTo(0, 5)
    expect(samples.at(-1)).toBeCloseTo(0, 5)
  })

  it('a move is a short knock', () => {
    const tail = renderSound('move', 48000).slice(48000 * 0.15)
    expect(tail.every((value) => Math.abs(value) < 0.02)).toBe(true)
  })
})

describe('playSound', () => {
  it('is a safe no-op without Web Audio (jsdom)', () => {
    expect(() => playSound('capture')).not.toThrow()
  })
})
