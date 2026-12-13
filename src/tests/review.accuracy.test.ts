import { describe, expect, it } from 'vitest'
import type { WhiteScore } from '@/engine/engine.types'
import { gameAccuracy, moveAccuracy } from '@/review/review.accuracy'
import { bandOf } from '@/review/review.classification'
import { DEFAULT_MULTIPLIER, expectedPointsFor, multiplierFor } from '@/review/win-probability'
import fixture from './fixtures/chesscom-reviews.json'

const cp = (value: number): WhiteScore => ({ kind: 'cp', cp: value })

describe('expected points', () => {
  it('an equal position is 0.5, both players add up to 1 and a forced mate is certain', () => {
    expect(expectedPointsFor(cp(0), 'w', 700)).toBe(0.5)
    expect(expectedPointsFor(cp(120), 'w', 700) + expectedPointsFor(cp(120), 'b', 700)).toBeCloseTo(1)
    expect(expectedPointsFor({ kind: 'mate', moves: 4, winner: 'b' }, 'b', 700)).toBe(1)
    expect(expectedPointsFor({ kind: 'mate', moves: 4, winner: 'b' }, 'w', 700)).toBe(0)
  })
  it('the same advantage is worth more to a stronger player; without a rating the curve is the middle one', () => {
    expect(multiplierFor(400)).toBe(multiplierFor(1000))
    expect(multiplierFor(2500)).toBeGreaterThan(multiplierFor(1500))
    expect(multiplierFor(null)).toBe(DEFAULT_MULTIPLIER)
    expect(expectedPointsFor(cp(200), 'w', 2500)).toBeGreaterThan(expectedPointsFor(cp(200), 'w', 700))
  })
})

describe('accuracy', () => {
  it('a move that loses nothing is 100 and a bigger loss always scores lower', () => {
    expect(moveAccuracy(0)).toBe(100)
    expect(moveAccuracy(-0.1)).toBe(100)
    expect(moveAccuracy(0.05)).toBeGreaterThan(moveAccuracy(0.1))
    expect(moveAccuracy(1)).toBeLessThan(1)
  })
  it('a flawless game is 100 for both; an error costs only the player who made it', () => {
    const flat = Array.from({ length: 41 }, () => cp(0))
    expect(gameAccuracy(flat, 'w').w).toBeCloseTo(100)
    expect(gameAccuracy(flat, 'w').b).toBeCloseTo(100)
    const whiteDrop = [...flat.slice(0, 21), ...Array.from({ length: 20 }, () => cp(-300))]
    const result = gameAccuracy(whiteDrop, 'w')
    expect(result.b).toBeCloseTo(100)
    expect(result.w).toBeLessThan(95)
    // The same evaluations when Black moved first: the error is Black's, and it is no error.
    expect(gameAccuracy(whiteDrop, 'b').w).toBeCloseTo(100)
  })
  it('positions without an evaluation are skipped; no evaluated move means no accuracy', () => {
    expect(gameAccuracy([cp(0), null, cp(0), cp(0)], 'w')).toMatchObject({ w: 100, b: null, moves: [null, null, 100] })
  })
})

describe('calibration on 24 anonymised Chess.com Game Reviews', () => {
  const score = (value: number): WhiteScore =>
    Math.abs(value) > 5000 ? { kind: 'mate', moves: 10_000 - Math.abs(value), winner: value > 0 ? 'w' : 'b' } : cp(value)
  const games = fixture.games.map((game) => ({ ...game, scores: game.evals.map(score), w: game.ratings[0]!, b: game.ratings[1]! }))

  it('accuracy is within 4 points of the one Chess.com shows, on average, and not biased', () => {
    const errors = games.flatMap((game) => {
      const result = gameAccuracy(game.scores, 'w', { w: game.w, b: game.b })
      return [result.w! - game.accuracy[0]!, result.b! - game.accuracy[1]!]
    })
    expect(errors).toHaveLength(48)
    expect(errors.reduce((sum, e) => sum + Math.abs(e), 0) / errors.length).toBeLessThan(4)
    expect(Math.abs(errors.reduce((sum, e) => sum + e, 0) / errors.length)).toBeLessThan(1)
  })

  it('the loss bands reproduce at least 80 % of its Excellent to Blunder verdicts', () => {
    const letters = { excellent: 'e', good: 'g', inaccuracy: 'i', mistake: 'm', blunder: 'B' } as const
    let total = 0
    let same = 0
    for (const game of games) {
      for (const [i, label] of [...game.labels].entries()) {
        const before = game.scores[i]!
        const after = game.scores[i + 1]!
        if (!'egimB'.includes(label) || before.kind === 'mate' || after.kind === 'mate') continue
        const color = i % 2 === 0 ? 'w' : 'b'
        total += 1
        if (letters[bandOf(expectedPointsFor(before, color, game[color]) - expectedPointsFor(after, color, game[color])) as keyof typeof letters] === label) same += 1
      }
    }
    expect(total).toBeGreaterThan(600)
    expect(same / total).toBeGreaterThan(0.8)
  })
})
