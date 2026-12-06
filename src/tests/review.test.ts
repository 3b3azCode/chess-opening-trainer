import { describe, expect, it } from 'vitest'
import { STARTING_FEN } from '@/chess'
import { boundedValue, matchingMoves, moveAccuracy, playerAccuracy, summarize } from '@/review/review.metrics'
import { classifyReviewMove } from '@/review/review.classification'
import { loadReviewGame, moverToWhite, ReviewError, runReview, whiteToMover } from '@/review/review.pipeline'
import { materialInvested } from '@/review/sacrifice'
import type { ReviewedMove } from '@/review/review.types'
import { SAMPLE_GAME_PGN } from '@/games/sample-game'
import type { EngineClassification, EngineEvidence, MoverScore } from '@/training/move-classification.types'
import { FakeAnalysisEngine } from './helpers/fakeAnalysisEngine'

const cpScore = (cp: number): MoverScore => ({ kind: 'cp', cp })

function evidence(over: Partial<EngineEvidence> & { baseline?: MoverScore; played?: MoverScore }): EngineEvidence {
  return {
    engineName: 'Stockfish',
    buildId: null,
    settings: { depth: 16, multiPv: 3 },
    baselineDepth: 16,
    playedDepth: 16,
    baseline: cpScore(0),
    played: cpScore(0),
    bestMoveUci: 'e2e4',
    bestMoveSan: 'e4',
    bestLineSan: [],
    playedLineSan: [],
    cpLoss: 0,
    mateTransition: 'none',
    method: 'baseline-line',
    candidates: [
      { uci: 'e2e4', san: 'e4', score: cpScore(0) },
      { uci: 'd2d4', san: 'd4', score: cpScore(-10) },
    ],
    ...over,
  }
}

function engine(quality: EngineClassification['quality'], ev: EngineEvidence): EngineClassification {
  return { status: 'classified', quality, evidence: ev, reason: null }
}

const base = { fenBefore: STARTING_FEN, uci: 'e2e4', legalMoveCount: 20, bookAfter: false, previousOpponentLoss: null as number | null }

describe('classifyReviewMove priority and criteria', () => {
  it('unclassified when evidence is missing', () => {
    const result = classifyReviewMove({ ...base, engine: { status: 'unclassified', quality: null, evidence: null, reason: 'engine-error' } })
    expect(result.category).toBe('unclassified')
  })

  it('maps engine qualities to categories', () => {
    expect(classifyReviewMove({ ...base, engine: engine('best', evidence({})) }).category).toBe('best')
    expect(classifyReviewMove({ ...base, uci: 'a2a3', engine: engine('excellent', evidence({ cpLoss: 8, played: cpScore(-8) })) }).category).toBe('excellent')
    expect(classifyReviewMove({ ...base, uci: 'a2a3', engine: engine('good', evidence({ cpLoss: 30, played: cpScore(-30) })) }).category).toBe('good')
    expect(classifyReviewMove({ ...base, uci: 'a2a3', engine: engine('inaccuracy', evidence({ cpLoss: 80, played: cpScore(-80) })) }).category).toBe('inaccuracy')
    expect(classifyReviewMove({ ...base, uci: 'a2a3', engine: engine('mistake', evidence({ cpLoss: 150, played: cpScore(-150) })) }).category).toBe('mistake')
    expect(classifyReviewMove({ ...base, uci: 'a2a3', engine: engine('blunder', evidence({ cpLoss: 400, played: cpScore(-400) })) }).category).toBe('blunder')
  })

  it('Book only when the dataset says so and the engine did not flag the move; blunders are never hidden', () => {
    expect(classifyReviewMove({ ...base, bookAfter: true, engine: engine('good', evidence({ cpLoss: 30 })) }).category).toBe('book')
    expect(classifyReviewMove({ ...base, bookAfter: true, uci: 'a2a3', engine: engine('mistake', evidence({ cpLoss: 150 })) }).category).toBe('mistake')
    expect(classifyReviewMove({ ...base, bookAfter: true, uci: 'a2a3', engine: engine('blunder', evidence({ cpLoss: 400 })) }).category).toBe('blunder')
    expect(classifyReviewMove({ ...base, bookAfter: false, engine: engine('good', evidence({ cpLoss: 30 })) }).category).not.toBe('book')
  })

  it('Great requires an only-move gap, a non-losing evaluation and a non-forced move', () => {
    const gap = evidence({ baseline: cpScore(50), candidates: [{ uci: 'e2e4', san: 'e4', score: cpScore(50) }, { uci: 'd2d4', san: 'd4', score: cpScore(-200) }] })
    expect(classifyReviewMove({ ...base, engine: engine('best', gap) }).category).toBe('great')
    expect(classifyReviewMove({ ...base, legalMoveCount: 1, engine: engine('best', gap) }).category).toBe('best')
    const small = evidence({ baseline: cpScore(50), candidates: [{ uci: 'e2e4', san: 'e4', score: cpScore(50) }, { uci: 'd2d4', san: 'd4', score: cpScore(0) }] })
    expect(classifyReviewMove({ ...base, engine: engine('best', small) }).category).toBe('best')
    const lost = evidence({ baseline: cpScore(-500), candidates: [{ uci: 'e2e4', san: 'e4', score: cpScore(-500) }, { uci: 'd2d4', san: 'd4', score: cpScore(-900) }] })
    expect(classifyReviewMove({ ...base, engine: engine('best', lost) }).category).toBe('best')
  })

  it('Brilliant requires a real sacrifice that is the engine’s clear first choice and not already winning', () => {
    const sac = evidence({ baseline: cpScore(50), played: cpScore(40), bestMoveUci: 'h5f6', candidates: [{ uci: 'h5f6', san: 'Nxf6+', score: cpScore(50) }, { uci: 'e1g1', san: 'O-O', score: cpScore(-120) }] })
    // Bxf7+ gives a bishop for a pawn (Kxf7), a real material investment.
    const fen2 = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
    expect(materialInvested(fen2, 'c4f7')).toBeGreaterThanOrEqual(200)
    const bril = classifyReviewMove({
      fenBefore: fen2,
      uci: 'c4f7',
      legalMoveCount: 30,
      bookAfter: false,
      previousOpponentLoss: null,
      engine: engine('best', { ...sac, bestMoveUci: 'c4f7', candidates: [{ uci: 'c4f7', san: 'Bxf7+', score: cpScore(50) }, { uci: 'e1g1', san: 'O-O', score: cpScore(-120) }] }),
    })
    expect(bril.category).toBe('brilliant')
    const winning = classifyReviewMove({
      fenBefore: fen2,
      uci: 'c4f7',
      legalMoveCount: 30,
      bookAfter: false,
      previousOpponentLoss: null,
      engine: engine('best', { ...sac, baseline: cpScore(800), candidates: [{ uci: 'c4f7', san: 'Bxf7+', score: cpScore(800) }, { uci: 'e1g1', san: 'O-O', score: cpScore(300) }] }),
    })
    expect(winning.category).not.toBe('brilliant')
    // A quiet best move without any sacrifice is never brilliant.
    const quiet = classifyReviewMove({ ...base, engine: engine('best', evidence({ baseline: cpScore(50), candidates: [{ uci: 'e2e4', san: 'e4', score: cpScore(50) }, { uci: 'd2d4', san: 'd4', score: cpScore(-200) }] })) })
    expect(quiet.category).toBe('great')
  })

  it('Miss: an inaccuracy that fails to use the opponent’s mistake, or a missed forced mate; blunders stay blunders', () => {
    const missed = evidence({ baseline: cpScore(300), played: cpScore(200), cpLoss: 100 })
    expect(classifyReviewMove({ ...base, uci: 'a2a3', previousOpponentLoss: 250, engine: engine('inaccuracy', missed) }).category).toBe('miss')
    expect(classifyReviewMove({ ...base, uci: 'a2a3', previousOpponentLoss: 20, engine: engine('inaccuracy', missed) }).category).toBe('inaccuracy')
    const mate = evidence({ baseline: { kind: 'mate', moves: 3 }, played: cpScore(600), mateTransition: 'mate-missed', cpLoss: null })
    expect(classifyReviewMove({ ...base, uci: 'a2a3', engine: engine('inaccuracy', mate) }).category).toBe('miss')
    const blunder = evidence({ baseline: { kind: 'mate', moves: 3 }, played: cpScore(-300), mateTransition: 'mate-missed', cpLoss: null })
    expect(classifyReviewMove({ ...base, uci: 'a2a3', engine: engine('blunder', blunder) }).category).toBe('blunder')
  })
})

describe('accuracy methodology', () => {
  it('bounded values and move accuracy', () => {
    expect(boundedValue({ kind: 'mate', moves: 3 })).toBe(1)
    expect(boundedValue({ kind: 'mate', moves: -3 })).toBe(-1)
    expect(boundedValue(cpScore(0))).toBe(0)
    expect(moveAccuracy(cpScore(0), cpScore(0))).toBe(100)
    expect(moveAccuracy(cpScore(0), cpScore(-50))).toBeCloseTo(88.3, 0)
    expect(moveAccuracy(cpScore(0), cpScore(-100))).toBeCloseTo(78.3, 0)
    expect(moveAccuracy(cpScore(0), { kind: 'mate', moves: -2 })).toBeLessThan(40)
    // Playing better than the engine's best is never penalised.
    expect(moveAccuracy(cpScore(0), cpScore(30))).toBe(100)
  })

  it('is unavailable with too little evidence', () => {
    const sample = { best: cpScore(0), played: cpScore(0) }
    expect(playerAccuracy([sample, sample], 2)).toBeNull()
    expect(playerAccuracy([sample, sample, sample], 10)).toBeNull()
    expect(playerAccuracy([sample, sample, sample], 5)).toBe(100)
  })

  it('score conversions round-trip between mover and White views', () => {
    for (const mover of ['w', 'b'] as const) {
      for (const score of [cpScore(40), { kind: 'mate', moves: 2 }, { kind: 'mate', moves: -2 }, { kind: 'mate', moves: 0 }] as MoverScore[]) {
        expect(whiteToMover(moverToWhite(score, mover), mover)).toEqual(score)
      }
    }
    expect(moverToWhite(cpScore(40), 'b')).toEqual({ kind: 'cp', cp: -40 })
  })
})

describe('counts and matching moves share one dataset', () => {
  const move = (ply: number, color: 'w' | 'b', category: ReviewedMove['category']): ReviewedMove =>
    ({ ply, color, category, san: 'x', forced: false }) as unknown as ReviewedMove
  const moves = [move(1, 'w', 'best'), move(2, 'b', 'blunder'), move(3, 'w', 'blunder'), move(4, 'b', 'unclassified'), move(5, 'w', 'blunder')]

  it('counts equal the matching list lengths and unclassified moves are not counted as categories', () => {
    const summary = summarize(moves, { bookSupported: false, samples: new Map() })
    expect(summary.w.counts.blunder).toBe(matchingMoves(moves, 'w', 'blunder').length)
    expect(summary.b.counts.blunder).toBe(1)
    expect(summary.b.unclassified).toBe(1)
    expect(summary.supported.book).toBe(false)
    expect(matchingMoves(moves, 'w', 'blunder').map((m) => m.ply)).toEqual([3, 5])
  })
})

describe('review pipeline (fake engine plumbing, not Stockfish results)', () => {
  const info = { name: 'Fake', buildLabel: 'Fake', buildId: 'fake', threads: 2, hashMb: 64 }

  it('loads the game, analyzes both players, and reports genuine progress', async () => {
    const game = loadReviewGame(SAMPLE_GAME_PGN)
    expect(game.records).toHaveLength(33)
    const fake = new FakeAnalysisEngine()
    const progress: number[] = []
    const result = await runReview(game, {
      client: fake as never,
      gameKey: 'k',
      contentHash: 'h',
      isBook: (fen) => fen.length > 0 && false,
      engineInfo: () => info,
      onProgress: (p) => progress.push(p.completed),
    })
    expect(result.moves).toHaveLength(33)
    expect(result.moves.filter((m) => m.color === 'w')).toHaveLength(17)
    expect(result.moves.filter((m) => m.color === 'b')).toHaveLength(16)
    expect(result.evals).toHaveLength(34)
    // 100% (33/33) only after the last ply; never earlier.
    expect(progress.at(-1)).toBe(33)
    expect(progress.filter((value) => value === 33)).toHaveLength(1)
    expect(progress).toEqual([...progress].sort((a, b) => a - b))
    expect(result.summary.w.counts.best + result.summary.b.counts.best + result.summary.w.unclassified).toBeGreaterThanOrEqual(0)
    // The last move is mate: classified from the rules, evaluated as mate for White.
    expect(result.moves.at(-1)?.evalAfter).toEqual({ kind: 'mate', moves: 0, winner: 'w' })
  })

  it('cancels without leaving a running search', async () => {
    const game = loadReviewGame(SAMPLE_GAME_PGN)
    const fake = new FakeAnalysisEngine()
    const controller = new AbortController()
    const promise = runReview(game, {
      client: fake as never,
      gameKey: 'k',
      contentHash: 'h',
      isBook: null,
      engineInfo: () => info,
      signal: controller.signal,
      onProgress: (p) => {
        if (p.completed === 5) controller.abort()
      },
    })
    await expect(promise).rejects.toMatchObject({ code: 'cancelled' })
    expect(fake.requests.length).toBeLessThan(40)
  })

  it('fails with an engine error, keeps completed plies, and resumes from them', async () => {
    const game = loadReviewGame(SAMPLE_GAME_PGN)
    const fake = new FakeAnalysisEngine()
    fake.failAfter = 8
    const kept: ReviewedMove[] = []
    await expect(
      runReview(game, { client: fake as never, gameKey: 'k', contentHash: 'h', isBook: null, engineInfo: () => info, onMove: (m) => kept.push(m) }),
    ).rejects.toMatchObject({ code: 'engine' })
    expect(kept.length).toBeGreaterThan(0)
    expect(kept.length).toBeLessThan(33)

    const healthy = new FakeAnalysisEngine()
    const existing = game.records.map((_, index) => kept[index] ?? null)
    const result = await runReview(game, { client: healthy as never, gameKey: 'k', contentHash: 'h', isBook: null, engineInfo: () => info, existing })
    expect(result.moves).toHaveLength(33)
    // Only the missing plies were searched again.
    expect(healthy.requests.length).toBeLessThan(33 * 2 - kept.length)
    expect(result.moves.slice(0, kept.length)).toEqual(kept)
  })

  it('rejects corrupt or empty games', () => {
    expect(() => loadReviewGame('1. e4 e5 2. Ke5')).toThrow(ReviewError)
    expect(() => loadReviewGame('[Event "x"]\n\n*')).toThrow(ReviewError)
  })
})
