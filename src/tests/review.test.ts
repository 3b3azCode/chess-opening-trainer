import { describe, expect, it } from 'vitest'
import { STARTING_FEN } from '@/chess'
import type { WhiteScore } from '@/engine/engine.types'
import { matchingMoves, summarize } from '@/review/review.metrics'
import { bandOf, classifyReviewMove } from '@/review/review.classification'
import type { ReviewMoveFacts } from '@/review/review.classification'
import { PositionEvalCache } from '@/review/review.analyzer'
import { loadReviewGame, moverToWhite, REVIEW_DEFAULTS, ReviewError, runReview, whiteToMover } from '@/review/review.pipeline'
import { materialInvested } from '@/review/sacrifice'
import type { ReviewedMove } from '@/review/review.types'
import { SAMPLE_GAME_PGN } from '@/games/sample-game'
import type { MoverScore } from '@/training/move-classification.types'
import { FakeAnalysisEngine } from './helpers/fakeAnalysisEngine'

const cp = (value: number): WhiteScore => ({ kind: 'cp', cp: value })
const mate = (moves: number, winner: 'w' | 'b'): WhiteScore => ({ kind: 'mate', moves, winner })

/** White to move from the start position; the engine's best move is e2e4 unless overridden. */
function facts(over: Partial<ReviewMoveFacts>): ReviewMoveFacts {
  return {
    mover: 'w',
    rating: null,
    uci: 'a2a3',
    fenBefore: STARTING_FEN,
    legalMoveCount: 20,
    bookAfter: false,
    best: cp(0),
    bestUci: 'e2e4',
    played: cp(0),
    second: null,
    previousOpponentLoss: null,
    beforeOpponentMove: null,
    isRecapture: false,
    ...over,
  }
}
const category = (over: Partial<ReviewMoveFacts>) => classifyReviewMove(facts(over)).category

describe('Expected Points bands (Chess.com thresholds; no rating = the default curve)', () => {
  it('band edges: 0.02 / 0.05 / 0.10 / 0.20', () => {
    expect(bandOf(0.0199)).toBe('excellent')
    expect(bandOf(0.02)).toBe('good')
    expect(bandOf(0.0499)).toBe('good')
    expect(bandOf(0.05)).toBe('inaccuracy')
    expect(bandOf(0.1)).toBe('mistake')
    expect(bandOf(0.1999)).toBe('mistake')
    expect(bandOf(0.2)).toBe('blunder')
  })

  it('maps real losses at an equal position', () => {
    expect(category({ uci: 'e2e4', played: cp(0) })).toBe('best')
    expect(category({ played: cp(-5) })).toBe('excellent') // 0.005 EP
    expect(category({ played: cp(-40) })).toBe('good') // 0.042
    expect(category({ played: cp(-100) })).toBe('inaccuracy') // 0.095
    expect(category({ played: cp(-200) })).toBe('mistake') // 0.145
    expect(category({ played: cp(-400) })).toBe('blunder') // 0.234
    expect(classifyReviewMove(facts({ played: cp(-100) })).epLoss).toBeCloseTo(0.095, 3)
  })

  it('works for Black (scores are White view)', () => {
    expect(category({ mover: 'b', best: cp(0), played: cp(400) })).toBe('blunder')
    expect(category({ mover: 'b', best: cp(0), played: cp(-20) })).toBe('best')
  })

  it('losing centipawns in a decided position costs little EP; no separate cap', () => {
    expect(category({ best: cp(900), played: cp(800) })).toBe('good') // 0.029
    expect(category({ best: cp(320), played: cp(100) })).toBe('mistake') // 0.105 at a playable position
  })

  it('the verdict depends on the rating of the player who moves', () => {
    const drop = { best: cp(240), played: cp(80) }
    expect(category({ ...drop, rating: 600 })).toBe('inaccuracy') // 0.062
    expect(category({ ...drop, rating: 2600 })).toBe('mistake') // 0.133
  })

  it('a move at least as good as the best one is Best; a slightly slower mate is Excellent', () => {
    expect(category({ played: cp(20) })).toBe('best')
    expect(category({ best: mate(2, 'w'), played: mate(3, 'w') })).toBe('excellent')
    expect(category({ best: mate(5, 'w'), played: mate(9, 'w') })).toBe('excellent')
    expect(category({ best: mate(2, 'w'), played: mate(5, 'w') })).toBe('miss') // much slower
    expect(category({ best: mate(2, 'w'), played: mate(1, 'w'), uci: 'e2e4' })).toBe('best')
  })

  it('walking into a forced mate is a blunder', () => {
    expect(category({ best: cp(0), played: mate(3, 'b') })).toBe('blunder')
  })

  it('unclassified without both evaluations', () => {
    expect(category({ best: null })).toBe('unclassified')
    expect(category({ played: null })).toBe('unclassified')
  })
})

describe('Book, Brilliant, Great and Miss need positive evidence', () => {
  it('Book only for dataset positions with a small loss; a theory mistake stays a mistake', () => {
    expect(category({ bookAfter: true, played: cp(-40) })).toBe('book')
    expect(category({ bookAfter: true, played: cp(-200) })).toBe('mistake')
  })

  it('Brilliant: a sound piece sacrifice, best or nearly best, not already winning, not left worse', () => {
    // Bxf7+ gives a bishop for a pawn (Kxf7): a real material investment.
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
    expect(materialInvested(fen, 'c4f7')).toBeGreaterThanOrEqual(200)
    const sac = { fenBefore: fen, uci: 'c4f7', bestUci: 'c4f7', legalMoveCount: 30 }
    expect(category({ ...sac, best: cp(50), played: cp(40) })).toBe('brilliant')
    expect(category({ ...sac, bestUci: 'e1g1', best: cp(50), played: cp(45) })).toBe('brilliant') // nearly best
    expect(category({ ...sac, best: cp(1000), played: cp(1000) })).toBe('best') // already completely winning
    expect(category({ ...sac, best: cp(-50), played: cp(-60) })).not.toBe('brilliant') // leaves a worse position
    expect(category({ ...sac, bestUci: 'e1g1', best: cp(50), played: cp(-100) })).toBe('mistake') // unsound: 0.137 EP
    expect(category({ ...sac, bookAfter: true, best: cp(50), played: cp(50) })).toBe('book')
    // A quiet move never is.
    expect(category({ uci: 'e2e4', best: cp(50), played: cp(50) })).toBe('best')
  })

  it('a king move is never Brilliant, even when it leaves material en prise', () => {
    // Ke2 unblocks the b4 bishop: Bxc3 wins the knight.
    const fen = '4k3/8/8/8/1b6/2N5/3K4/8 w - - 0 1'
    expect(materialInvested(fen, 'd2e2')).toBeGreaterThanOrEqual(200)
    expect(category({ fenBefore: fen, uci: 'd2e2', bestUci: 'd2e2', legalMoveCount: 10, best: cp(0), played: cp(0) })).toBe('best')
  })

  it('escaping a check is never Great', () => {
    // 1.e4 f5 2.Qh5+: Black must answer the check.
    const fen = 'rnbqkbnr/ppppp1pp/8/5p1Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2'
    expect(category({ mover: 'b', fenBefore: fen, uci: 'g7g6', bestUci: 'g7g6', legalMoveCount: 2, best: cp(0), played: cp(0), second: mate(1, 'w') })).toBe('best')
  })

  it('Great: the only good move when the outcome is at stake (MultiPV 2 evidence)', () => {
    const top = { uci: 'e2e4', best: cp(50), played: cp(50) }
    expect(category({ ...top, second: cp(-260) })).toBe('great') // gap 0.23
    expect(category({ ...top, second: cp(0) })).toBe('best') // small gap
    expect(category({ ...top, second: null })).toBe('best') // not measured: no claim
    expect(category({ ...top, second: cp(-260), isRecapture: true })).toBe('best')
    expect(category({ ...top, second: cp(-260), legalMoveCount: 1 })).toBe('best')
    expect(category({ uci: 'a2a3', best: cp(50), played: cp(50), second: cp(-260) })).toBe('best') // not the engine's move
    // Punishing a mistake: a smaller gap is enough, also while answering a check.
    expect(category({ ...top, second: cp(-70) })).toBe('best') // gap 0.13
    expect(category({ ...top, second: cp(-70), previousOpponentLoss: 0.15 })).toBe('great')
    expect(category({ ...top, second: cp(-70), previousOpponentLoss: 0.15, isRecapture: true })).toBe('best')
    // Already won either way: the alternative still wins, so the move is not critical.
    expect(category({ uci: 'e2e4', best: mate(3, 'w'), played: mate(2, 'w'), second: cp(500) })).toBe('best')
    // Still lost after the best move.
    expect(category({ uci: 'e2e4', best: cp(-500), played: cp(-500), second: cp(-1000) })).toBe('best')
  })

  it('Miss: gives back the opponent’s mistake without making things worse; or a missed forced mate', () => {
    const gift = { previousOpponentLoss: 0.2, beforeOpponentMove: cp(0), best: cp(400) }
    expect(category({ ...gift, played: cp(20) })).toBe('miss')
    expect(category({ ...gift, played: cp(-150) })).toBe('blunder') // worse than before the gift
    expect(category({ ...gift, previousOpponentLoss: 0.05, played: cp(20) })).toBe('blunder')
    expect(category({ ...gift, beforeOpponentMove: cp(-600), best: cp(-100), played: cp(-700) })).toBe('blunder') // simply losing
    expect(category({ best: mate(3, 'w'), played: cp(300) })).toBe('miss')
    expect(category({ best: mate(12, 'w'), played: cp(900) })).toBe('good') // a long mate, still winning
    expect(category({ best: mate(3, 'w'), played: cp(-100) })).toBe('blunder')
  })
})

describe('score conversions', () => {
  it('round-trip between mover and White views', () => {
    for (const mover of ['w', 'b'] as const) {
      for (const score of [{ kind: 'cp', cp: 40 }, { kind: 'mate', moves: 2 }, { kind: 'mate', moves: -2 }, { kind: 'mate', moves: 0 }] as MoverScore[]) {
        expect(whiteToMover(moverToWhite(score, mover), mover)).toEqual(score)
      }
    }
    expect(moverToWhite({ kind: 'cp', cp: 40 }, 'b')).toEqual({ kind: 'cp', cp: -40 })
  })
})

describe('counts and matching moves share one dataset', () => {
  const move = (ply: number, color: 'w' | 'b', cat: ReviewedMove['category']): ReviewedMove =>
    ({ ply, color, category: cat, san: 'x', forced: false, accuracy: 90 }) as unknown as ReviewedMove
  const moves = [move(1, 'w', 'best'), move(2, 'b', 'blunder'), move(3, 'w', 'blunder'), move(4, 'b', 'unclassified'), move(5, 'w', 'blunder')]

  it('counts equal the matching list lengths and unclassified moves are not counted as categories', () => {
    const summary = summarize(moves, { bookSupported: false, accuracy: { w: 81.26, b: 50 } })
    expect(summary.w.counts.blunder).toBe(matchingMoves(moves, 'w', 'blunder').length)
    expect(summary.b.counts.blunder).toBe(1)
    expect(summary.b.unclassified).toBe(1)
    expect(summary.supported.book).toBe(false)
    expect(matchingMoves(moves, 'w', 'blunder').map((m) => m.ply)).toEqual([3, 5])
    expect(summary.w.accuracy).toBe(81.3)
    // Black has only 2 moves: too little evidence for an accuracy.
    expect(summary.b.accuracy).toBeNull()
  })
})

describe('review pipeline (fake engine plumbing, not Stockfish results)', () => {
  const info = { name: 'Fake', buildLabel: 'Fake', buildId: 'fake', threads: 2, hashMb: 64 }
  const base = { gameKey: 'k', contentHash: 'h', isBook: null, engineInfo: () => info }

  it('scores every position once, with consistent evaluations, real progress and full strength', async () => {
    const game = loadReviewGame(SAMPLE_GAME_PGN)
    expect(game.records).toHaveLength(33)
    const fake = new FakeAnalysisEngine()
    const progress: { stage: string; completed: number; total: number }[] = []
    const result = await runReview(game, { ...base, clients: [fake], onProgress: (p) => progress.push(p) })
    expect(result.moves).toHaveLength(33)
    expect(result.evals).toHaveLength(34)
    expect(result.algorithmVersion).toBe(5)
    expect(result.settings).toEqual({ depth: 16, verifyDepth: 18, verifyMs: 0, multiPv: 1 })
    // Searches are bounded by nodes, not time: the same on a fast and a slow device.
    expect(fake.requests.every((r) => r.limits.movetime === undefined && (r.limits.nodes ?? 0) > 0)).toBe(true)
    // One scan search per non-terminal position (the last position is mate: scored from the rules).
    const scan = fake.requests.filter((r) => r.limits.depth === 16 && r.multiPv === 1)
    expect(new Set(scan.map((r) => r.position.moves.join(' '))).size).toBe(scan.length)
    expect(scan).toHaveLength(33)
    // Never strength-limited, never MultiPV above 2.
    expect(fake.requests.every((r) => r.limitElo === undefined && r.multiPv <= 2)).toBe(true)
    // The played move's score is the next move's "before" score: one consistent sequence.
    for (let i = 0; i + 1 < result.moves.length; i += 1) {
      const move = result.moves[i] as ReviewedMove
      const next = result.moves[i + 1] as ReviewedMove
      if (move.depth === next.depth) expect(move.evalAfter).toEqual(next.evalBefore)
    }
    expect(result.moves.at(-1)?.evalAfter).toEqual({ kind: 'mate', moves: 0, winner: 'w' })
    // Scan progress is monotonic and reaches 33/33 once; verification follows.
    const scanDone = progress.filter((p) => p.stage === 'scan').map((p) => p.completed)
    expect(scanDone).toEqual([...scanDone].sort((a, b) => a - b))
    expect(scanDone.filter((c) => c === 33)).toHaveLength(1)
    const last = progress.at(-1)
    expect(last?.stage).toBe('verify')
    expect(last?.completed).toBe(last?.total)
    // Accuracy values exist for both players.
    expect(result.summary.w.accuracy).not.toBeNull()
    expect(result.summary.b.accuracy).not.toBeNull()
  })

  it('splits the searches over several engines and gets the same review as with one', async () => {
    const game = loadReviewGame(SAMPLE_GAME_PGN)
    const one = new FakeAnalysisEngine()
    const single = await runReview(game, { ...base, clients: [one] })
    const pool = [new FakeAnalysisEngine(), new FakeAnalysisEngine(), new FakeAnalysisEngine()]
    const shown: number[] = []
    const split = await runReview(game, { ...base, clients: pool, onMove: (move) => shown.push(move.ply) })
    expect(split.moves).toEqual(single.moves.map((move) => ({ ...move })))
    expect(split.summary).toEqual(single.summary)
    // Every engine did part of the work, and together exactly the searches of one engine.
    expect(pool.every((engine) => engine.requests.length > 0)).toBe(true)
    expect(pool.reduce((sum, engine) => sum + engine.requests.length, 0)).toBe(one.requests.length)
    // Every ply was shown during the scan, in game order (the move list cannot have gaps).
    const firstShown = shown.filter((ply, index) => shown.indexOf(ply) === index)
    expect(firstShown).toEqual(Array.from({ length: 33 }, (_, i) => i + 1))
  })

  it('verifies critical moves at the verification depth, from two same-depth evaluations', async () => {
    const game = loadReviewGame(SAMPLE_GAME_PGN)
    // Every position: +30 for the side to move, so each move loses about 0.06 EP (an inaccuracy).
    const fake = new FakeAnalysisEngine()
    const result = await runReview(game, { ...base, clients: [fake] })
    const verified = fake.requests.filter((r) => r.limits.depth === REVIEW_DEFAULTS.verifyDepth && r.multiPv === 1)
    expect(verified.length).toBeGreaterThan(0)
    const inaccurate = result.moves.filter((m) => m.category === 'inaccuracy')
    expect(inaccurate.length).toBeGreaterThan(0)
    expect(inaccurate.every((m) => m.depth === REVIEW_DEFAULTS.verifyDepth)).toBe(true)
  })

  it('cancels without leaving a running search', async () => {
    const game = loadReviewGame(SAMPLE_GAME_PGN)
    const fake = new FakeAnalysisEngine()
    const controller = new AbortController()
    const promise = runReview(game, {
      ...base,
      clients: [fake],
      signal: controller.signal,
      onProgress: (p) => {
        if (p.completed === 5) controller.abort()
      },
    })
    await expect(promise).rejects.toMatchObject({ code: 'cancelled' })
    expect(fake.requests.length).toBeLessThan(10)
  })

  it('fails with an engine error; a retry with the same cache only searches what is missing', async () => {
    const game = loadReviewGame(SAMPLE_GAME_PGN)
    const cache = new PositionEvalCache()
    const failing = new FakeAnalysisEngine()
    failing.failAfter = 8
    await expect(runReview(game, { ...base, clients: [failing], cache })).rejects.toMatchObject({ code: 'engine' })
    expect(cache.size).toBe(8)

    const healthy = new FakeAnalysisEngine()
    await runReview(game, { ...base, clients: [healthy], cache })
    const fresh = new FakeAnalysisEngine()
    await runReview(game, { ...base, clients: [fresh] })
    expect(healthy.requests.length).toBe(fresh.requests.length - 8)
  })

  it('rejects corrupt or empty games', () => {
    expect(() => loadReviewGame('1. e4 e5 2. Ke5')).toThrow(ReviewError)
    expect(() => loadReviewGame('[Event "x"]\n\n*')).toThrow(ReviewError)
  })
})
