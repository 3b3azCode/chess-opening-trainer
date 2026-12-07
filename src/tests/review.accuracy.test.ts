import { describe, expect, it } from 'vitest'
import { gameAccuracy, harmonicMean, moveAccuracyFromWin, populationStdDev, weightedMean } from '@/review/review.accuracy'
import { expectedPoints, winPercent, winPercentFromCp } from '@/review/win-probability'
import fixture from './fixtures/lichess-accuracy.json'

describe('win percent (scalachess WinPercent, verified source)', () => {
  it('logistic curve with a ±1000 cp ceiling; mates use the ceiling', () => {
    expect(winPercentFromCp(0)).toBe(50)
    expect(winPercentFromCp(100)).toBeCloseTo(59.1, 1)
    expect(winPercentFromCp(-100)).toBeCloseTo(40.9, 1)
    expect(winPercentFromCp(5000)).toBe(winPercentFromCp(1000))
    expect(winPercent({ kind: 'mate', moves: 3 })).toBe(winPercentFromCp(1000))
    expect(winPercent({ kind: 'mate', moves: -3 })).toBe(winPercentFromCp(-1000))
  })
  it('expected points treat a forced mate as certain', () => {
    expect(expectedPoints({ kind: 'mate', moves: 4 })).toBe(1)
    expect(expectedPoints({ kind: 'mate', moves: -4 })).toBe(0)
    expect(expectedPoints({ kind: 'cp', cp: 0 })).toBe(0.5)
  })
})

describe('Lichess accuracy formula (AccuracyPercent.scala)', () => {
  it('per move', () => {
    expect(moveAccuracyFromWin(50, 50)).toBe(100)
    expect(moveAccuracyFromWin(50, 70)).toBe(100)
    expect(moveAccuracyFromWin(50, 40)).toBeCloseTo(64.58, 2)
    expect(moveAccuracyFromWin(50, 0)).toBeCloseTo(9.53, 2)
    expect(moveAccuracyFromWin(97.5, 2.5)).toBe(0)
  })
  it('statistics helpers match scalalib Maths', () => {
    expect(populationStdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2)
    expect(weightedMean([[100, 1], [50, 3]])).toBeCloseTo(62.5)
    expect(weightedMean([])).toBeNull()
    // Values are floored at 1 (a 0 % move does not make the mean 0).
    expect(harmonicMean([0, 100])).toBeCloseTo(2 / (1 + 0.01))
  })
  it('a flawless sequence is 100 for both players; a lost piece costs the mover only', () => {
    const flat = Array.from({ length: 41 }, () => 50)
    expect(gameAccuracy(flat, 'w')).toMatchObject({ w: 100, b: 100 })
    const drop = [...flat.slice(0, 20), ...Array.from({ length: 21 }, () => winPercentFromCp(-300))]
    const result = gameAccuracy(drop, 'w')
    // Position 19 → 20 is ply 20, a Black move: Black's win percent rose, White's did not drop.
    expect(result.w).toBe(100)
    expect(result.b).toBe(100)
    const whiteDrop = [...flat.slice(0, 21), ...Array.from({ length: 20 }, () => winPercentFromCp(-300))]
    const r2 = gameAccuracy(whiteDrop, 'w')
    expect(r2.b).toBe(100)
    // One blunder (−0.25 EP) in 20 moves: the harmonic mean pulls the score well below 95.
    expect(r2.w).toBeLessThan(90)
  })

  it.each(fixture.games)('reproduces Lichess’s reported accuracy for game $id', (game) => {
    const cps = [15, ...game.evals.map((e) => ('cp' in e ? (e.cp as number) : (e.mate as number) > 0 ? 1000 : -1000))]
    const result = gameAccuracy(
      cps.map((cp) => winPercentFromCp(cp)),
      'w',
    )
    expect(Math.round(result.w as number)).toBe(game.accuracy.w)
    expect(Math.round(result.b as number)).toBe(game.accuracy.b)
  })
})
