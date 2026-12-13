import { describe, expect, it } from 'vitest'
import type { WhiteScore } from '@/engine/engine.types'
import { accuracyOnScale, gameAccuracy, moveAccuracy } from '@/review/review.accuracy'
import type { GameAccuracy } from '@/review/review.accuracy'
import { bandOf } from '@/review/review.classification'
import { calibratedCp, DEFAULT_MULTIPLIER, expectedPointsAt, expectedPointsFor, multiplierFor } from '@/review/win-probability'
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

describe('calibrated scale', () => {
  it('keeps the sign and the order of scores and shrinks clear advantages', () => {
    expect(calibratedCp(0)).toBe(0)
    expect(calibratedCp(-620)).toBeCloseTo(-calibratedCp(620))
    const steps = Array.from({ length: 60 }, (_, i) => calibratedCp(i * 25))
    expect(steps.every((value, i) => i === 0 || value > steps[i - 1]!)).toBe(true)
    expect(calibratedCp(620)).toBeGreaterThan(380)
    expect(calibratedCp(620)).toBeLessThan(420)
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

describe('calibration on 62 anonymised Chess.com Game Reviews', () => {
  const score = (value: number): WhiteScore =>
    Math.abs(value) > 5000 ? { kind: 'mate', moves: 10_000 - Math.abs(value), winner: value > 0 ? 'w' : 'b' } : cp(value)
  const games = fixture.games
  const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length
  const errorsOf = (list: typeof games, result: (game: (typeof games)[number]) => GameAccuracy): number[] =>
    list.flatMap((game) => {
      const accuracy = result(game)
      return [accuracy.w! - game.accuracy[0]!, accuracy.b! - game.accuracy[1]!]
    })

  it('on Chess.com’s own evaluations the formula is within about 2 points of the accuracy it shows', () => {
    const errors = errorsOf(games, (game) => accuracyOnScale(game.evals.map(score), 'w'))
    expect(errors).toHaveLength(124)
    expect(mean(errors.map(Math.abs))).toBeLessThan(2.1)
    expect(Math.abs(mean(errors))).toBeLessThan(0.5)
    expect(Math.max(...errors.map(Math.abs))).toBeLessThan(9)
  })

  it('on this app’s Stockfish the accuracy is within about 3 points, and never far off', () => {
    const own = games.filter((game) => game.stockfish !== undefined)
    const errors = errorsOf(own, (game) => gameAccuracy(game.stockfish!.map(score), 'w'))
    expect(errors).toHaveLength(122)
    expect(mean(errors.map(Math.abs))).toBeLessThan(3)
    expect(Math.abs(mean(errors))).toBeLessThan(0.5)
    expect(Math.max(...errors.map(Math.abs))).toBeLessThan(12)
    expect(errors.filter((error) => Math.abs(error) <= 5).length / errors.length).toBeGreaterThan(0.8)
  })

  it('the calibrated scale brings Stockfish’s scores close to Chess.com’s', () => {
    const gap = (scale: (value: number) => number): number =>
      mean(
        games.flatMap((game) =>
          (game.stockfish ?? []).flatMap((value, i) => {
            const theirs = game.evals[i]!
            return Math.abs(value) > 5000 || Math.abs(theirs) > 5000 ? [] : [Math.abs(scale(value) - theirs)]
          }),
        ),
      )
    expect(gap(calibratedCp)).toBeLessThan(gap((value) => value) / 2)
  })

  it('on its own evaluations the loss bands reproduce at least 80 % of its Excellent to Blunder verdicts', () => {
    const letters = { excellent: 'e', good: 'g', inaccuracy: 'i', mistake: 'm', blunder: 'B' } as const
    let total = 0
    let same = 0
    for (const game of games) {
      for (const [i, label] of [...game.labels].entries()) {
        const before = score(game.evals[i]!)
        const after = score(game.evals[i + 1]!)
        if (!'egimB'.includes(label) || before.kind === 'mate' || after.kind === 'mate') continue
        const color = i % 2 === 0 ? 'w' : 'b'
        const k = multiplierFor(game.ratings[i % 2]!)
        total += 1
        if (letters[bandOf(expectedPointsAt(before, color, k) - expectedPointsAt(after, color, k)) as keyof typeof letters] === label) same += 1
      }
    }
    expect(total).toBeGreaterThan(1500)
    expect(same / total).toBeGreaterThan(0.8)
  })
})
