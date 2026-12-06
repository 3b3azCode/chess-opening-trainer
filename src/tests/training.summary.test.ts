import { beforeEach, describe, expect, it } from 'vitest'
import { clearSessionResults, loadSessionResults, MAX_RESULTS, saveSessionResult, SESSION_RESULTS_KEY } from '@/storage/session-results'
import {
  buildSessionResult,
  computeStats,
  positionsForReview,
  reviewItemsFromResult,
  toReviewItems,
} from '@/training/session-summary.service'
import { harness } from './helpers/training'

const PIANISSIMO = { kind: 'variation', variationId: 'italian.giuoco-piano.pianissimo' } as const

/** e4 (first try), Nf3 after one wrong attempt, Bc4 after a hint, c3 revealed. */
function scriptedSession() {
  let clock = 1000
  const h = harness({ scope: PIANISSIMO, strategy: 'fixed', length: { kind: 'rounds', count: 1 } }, { now: () => clock })
  h.session.start()
  h.play('e4')
  h.reply()
  h.play('a3')
  h.play('Nf3')
  h.reply()
  h.session.requestHint()
  h.play('Bc4')
  h.reply()
  h.session.reveal()
  h.play('c3')
  h.reply()
  clock = 61_000
  h.session.end()
  return h
}

describe('session statistics', () => {
  it('counts first-attempt recall independently of retries, hints and reveals', () => {
    const h = scriptedSession()
    const stats = computeStats(h.session.getState())
    expect(stats.positions).toBe(4)
    expect(stats.attempts).toBe(5)
    expect(stats.firstAttemptCorrect).toBe(1)
    expect(stats.recallAccuracy).toBeCloseTo(0.25)
    expect(stats.correctPositions).toBe(1)
    expect(stats.incorrectPositions).toBe(3)
    expect(stats.incorrectAttempts).toBe(1)
    expect(stats.outsideRepertoire).toBe(1)
    expect(stats.hintedPositions).toBe(1)
    expect(stats.revealed).toBe(1)
    expect(stats.hintsUsed).toBe(1 + 4)
    expect(stats.bookMoves).toBe(4)
    expect(stats.durationMs).toBe(60_000)
  })

  it('separates completion from recall accuracy', () => {
    const h = scriptedSession()
    const stats = computeStats(h.session.getState())
    expect(stats.roundsCompleted).toBe(0)
    expect(stats.roundsIncomplete).toBe(1)
    expect(stats.completion).toBe(0)
  })

  it('counts accepted alternatives separately (they still count as correct)', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed' })
    h.session.start()
    for (const san of ['e4', 'Nf3', 'Bc4']) {
      h.play(san)
      h.reply()
    }
    h.play('d3')
    const stats = computeStats(h.session.getState())
    expect(stats.acceptedAlternatives).toBe(1)
    expect(stats.firstAttemptCorrect).toBe(4)
  })

  it('has no accuracy value when nothing was attempted', () => {
    const h = harness({ scope: PIANISSIMO })
    h.session.start()
    expect(computeStats(h.session.getState()).recallAccuracy).toBeNull()
  })

  it('reconstructs mistake-review positions from history, not from the board', () => {
    const h = scriptedSession()
    const state = h.session.getState()
    const accepted = new Map(state.attempts.map((attempt) => [attempt.attemptId, attempt.accepted]))
    const review = positionsForReview(state.positions, (id) => accepted.get(id) === true)
    expect(review.map((record) => record.expectedSan[0])).toEqual(['c3', 'Bc4', 'Nf3'])
    const items = toReviewItems(review)
    expect(items[2]).toMatchObject({ history: ['e2e4', 'e7e5'], expectedSan: ['Nf3'] })

    const replay = harness({ mode: 'review', reviewItems: items })
    replay.session.start()
    expect(replay.session.getState().decision?.recommended.san).toBe('c3')
    expect(replay.sans()).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'])
  })
})

describe('session result storage', () => {
  beforeEach(() => clearSessionResults())

  it('stores a versioned, bounded result and reads review items back', () => {
    const h = scriptedSession()
    const result = buildSessionResult(h.session.getState(), h.session.chess.exportPgn())
    expect(saveSessionResult(result)).toBe(true)
    const [loaded] = loadSessionResults()
    expect(loaded?.version).toBe(1)
    expect(loaded?.stats.firstAttemptCorrect).toBe(1)
    expect(reviewItemsFromResult(loaded!).map((item) => item.expectedSan[0])).toEqual(['c3', 'Bc4', 'Nf3'])
    expect(JSON.parse(localStorage.getItem(SESSION_RESULTS_KEY)!).version).toBe(1)
  })

  it('keeps only the newest results and replaces by id', () => {
    const h = scriptedSession()
    const base = buildSessionResult(h.session.getState(), '')
    for (let index = 0; index < MAX_RESULTS + 5; index += 1) saveSessionResult({ ...base, id: `r${index}` })
    saveSessionResult({ ...base, id: 'r24', finalPgn: 'updated' })
    const results = loadSessionResults()
    expect(results).toHaveLength(MAX_RESULTS)
    expect(results[0]).toMatchObject({ id: 'r24', finalPgn: 'updated' })
  })

  it('ignores corrupt or unknown data', () => {
    localStorage.setItem(SESSION_RESULTS_KEY, '{not json')
    expect(loadSessionResults()).toEqual([])
    localStorage.setItem(SESSION_RESULTS_KEY, JSON.stringify({ version: 99, results: [] }))
    expect(loadSessionResults()).toEqual([])
  })
})
