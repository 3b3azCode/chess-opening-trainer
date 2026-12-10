import { beforeEach, describe, expect, it } from 'vitest'
import {
  DAY_MS,
  EMPTY_PROGRESS,
  INITIAL_EASE,
  MAX_EASE,
  MIN_EASE,
  RELEARN_MS,
  activityTotals,
  applySession,
  applySessions,
  cardId,
  dailyActivity,
  gradeOf,
  lineDecisionKeys,
  lineProgress,
  masteryLevel,
  mistakeQueue,
  recallTrend,
  reviewItemOf,
  schedule,
  scopeMastery,
  smartQueue,
  strength,
  streaks,
  validEntries,
} from '@/progress'
import type { PositionCard, SrsState } from '@/progress'
import { PROGRESS_KEY, loadProgress, saveProgress } from '@/storage/progress-storage'
import { SESSION_RESULTS_KEY, saveSessionResult } from '@/storage/session-results'
import { useProgressStore } from '@/stores/progress.store'
import { buildSessionResult } from '@/training/session-summary.service'
import type { SessionResult, StoredPosition } from '@/training/session-summary.service'
import type { PositionOutcome } from '@/training/training.types'
import { harness, repertoire } from './helpers/training'

const NOW = new Date(2026, 11, 10, 12, 0, 0).getTime()
const PIANISSIMO = 'italian.giuoco-piano.pianissimo'
const line = repertoire.getPrincipalLine(PIANISSIMO)!
const whitePlies = line.plies.filter((ply) => ply.color === 'w' && ply.role !== 'mistake')

function position(index: number, outcome: PositionOutcome, wrong = 0): StoredPosition {
  const ply = whitePlies[index]!
  const history = line.plies.slice(0, ply.ply - 1).map((item) => item.uci)
  return {
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    history,
    key: ply.fromKey,
    expectedSan: [ply.san],
    variationIds: [PIANISSIMO],
    outcome,
    hintLevel: outcome === 'hinted' ? 1 : outcome === 'revealed' ? 4 : 0,
    revealed: outcome === 'revealed',
    attempts: [
      ...Array.from({ length: wrong }, () => ({ san: 'a3', uci: 'a2a3', verdict: 'outside-repertoire', accepted: false, engineQuality: null })),
      ...(outcome === 'revealed' ? [] : [{ san: ply.san, uci: ply.uci, verdict: 'repertoire-primary', accepted: true, engineQuality: null }]),
    ],
  }
}

function result(id: string, endedAt: number, positions: StoredPosition[], extra: Partial<SessionResult> = {}): SessionResult {
  const firstTry = positions.filter((item) => item.outcome === 'first-try').length
  return {
    version: 1,
    id,
    openingId: 'italian-game',
    mode: 'guided',
    scope: { kind: 'variation', variationId: PIANISSIMO },
    strategy: 'fixed',
    startedAt: endedAt - 60_000,
    endedAt,
    completion: 'length-reached',
    stats: {
      positions: positions.length,
      attempts: positions.length,
      firstAttemptCorrect: firstTry,
      correctPositions: firstTry,
      incorrectPositions: positions.length - firstTry,
      incorrectAttempts: positions.reduce((sum, item) => sum + item.attempts.filter((a) => !a.accepted).length, 0),
      acceptedAlternatives: 0,
      outsideRepertoire: 0,
      knownMistakes: 0,
      hintsUsed: 0,
      hintedPositions: positions.filter((item) => item.outcome === 'hinted').length,
      revealed: positions.filter((item) => item.revealed).length,
      bookMoves: 0,
      engineClassified: 0,
      engineQuality: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, great: 0, brilliant: 0, 'missed-win': 0 },
      enginePending: 0,
      recallAccuracy: positions.length === 0 ? null : firstTry / positions.length,
      roundsCompleted: 1,
      roundsIncomplete: 0,
      targetRounds: 1,
      completion: 1,
      durationMs: 60_000,
      completedVariationIds: [PIANISSIMO],
    },
    positions,
    finalPgn: '',
    ...extra,
  }
}

describe('spaced repetition scheduler', () => {
  it('maps real outcomes to grades (unresolved is not graded)', () => {
    expect(gradeOf('first-try')).toBe(5)
    expect(gradeOf('after-retry')).toBe(3)
    expect(gradeOf('hinted')).toBe(2)
    expect(gradeOf('revealed')).toBe(1)
    expect(gradeOf('unresolved')).toBeNull()
  })

  it('grows intervals 1, 3, then by ease on on-time first-try reviews', () => {
    let srs = schedule(null, 5, NOW)
    expect(srs).toMatchObject({ intervalDays: 1, repetitions: 1, dueAt: NOW + DAY_MS })
    srs = schedule(srs, 5, srs.dueAt)
    expect(srs.intervalDays).toBe(3)
    const ease = srs.ease
    srs = schedule(srs, 5, srs.dueAt)
    expect(srs.intervalDays).toBe(Math.round(3 * ease))
    expect(srs.repetitions).toBe(3)
  })

  it('grows hard passes slowly and lowers ease', () => {
    const first = schedule(null, 3, NOW)
    expect(first.ease).toBeCloseTo(INITIAL_EASE - 0.14)
    const second = schedule(first, 3, first.dueAt)
    expect(second.intervalDays).toBe(2)
    const third = schedule({ ...second, intervalDays: 10 }, 3, second.dueAt)
    expect(third.intervalDays).toBe(12)
  })

  it('lapses a learned card on failure and makes it due again the same day', () => {
    const learned: SrsState = { ease: 2.5, intervalDays: 10, repetitions: 3, lapses: 0, dueAt: NOW, lastReviewedAt: NOW - 10 * DAY_MS, lastGrade: 5 }
    const failed = schedule(learned, 2, NOW)
    expect(failed).toMatchObject({ intervalDays: 0, repetitions: 0, lapses: 1, dueAt: NOW + RELEARN_MS, lastGrade: 2 })
    expect(failed.ease).toBeCloseTo(2.3)
    // Failing again while relearning is not a new lapse.
    expect(schedule(failed, 1, NOW + RELEARN_MS).lapses).toBe(1)
  })

  it('does not lengthen the interval on an early pass, but counts an early failure', () => {
    const srs = schedule(schedule(null, 5, NOW), 5, NOW + DAY_MS)
    const early = schedule(srs, 5, NOW + DAY_MS + 1000)
    expect(early.intervalDays).toBe(srs.intervalDays)
    expect(early.dueAt).toBe(srs.dueAt)
    expect(schedule(srs, 2, NOW + DAY_MS + 1000).repetitions).toBe(0)
  })

  it('keeps ease within bounds and caps intervals', () => {
    let srs = schedule(null, 5, NOW)
    for (let i = 0; i < 30; i += 1) srs = schedule(srs, 5, srs.dueAt)
    expect(srs.ease).toBe(MAX_EASE)
    expect(srs.intervalDays).toBe(365)
    for (let i = 0; i < 20; i += 1) srs = schedule(srs, 1, srs.dueAt)
    expect(srs.ease).toBe(MIN_EASE)
  })

  it('derives strength and mastery level from the schedule', () => {
    const base: SrsState = { ease: 2.5, intervalDays: 21, repetitions: 4, lapses: 0, dueAt: NOW, lastReviewedAt: NOW, lastGrade: 5 }
    expect(strength(base)).toBe(1)
    expect(masteryLevel(base)).toBe('mastered')
    expect(strength({ ...base, intervalDays: 3 })).toBeGreaterThan(strength({ ...base, intervalDays: 1 }))
    expect(masteryLevel({ ...base, intervalDays: 5 })).toBe('reviewing')
    expect(masteryLevel({ ...base, repetitions: 1, intervalDays: 1 })).toBe('learning')
    expect(strength({ ...base, lastGrade: 2, intervalDays: 0 })).toBe(0)
    expect(masteryLevel(null)).toBe('new')
  })
})

describe('session ingestion', () => {
  it('creates one card per position with the worst outcome of the session', () => {
    const state = applySession(EMPTY_PROGRESS, result('s1', NOW, [position(0, 'first-try'), position(1, 'after-retry', 1), position(0, 'hinted')]))
    const e4 = state.cards[cardId('italian-game', whitePlies[0]!.fromKey)]!
    expect(e4.srs.lastGrade).toBe(2)
    expect(e4.lastOutcome).toBe('hinted')
    expect(e4.stats).toMatchObject({ reviews: 1, hinted: 1, firstTry: 0 })
    expect(e4.lastMistakeAt).toBe(NOW)
    const nf3 = state.cards[cardId('italian-game', whitePlies[1]!.fromKey)]!
    expect(nf3.srs.lastGrade).toBe(3)
    expect(nf3.stats.wrongAttempts).toBe(1)
    expect(state.sessions).toHaveLength(1)
    expect(state.sessions[0]).toMatchObject({ id: 's1', positions: 3, firstTry: 1 })
  })

  it('applies a session once and ignores unresolved positions and Learn sessions', () => {
    const once = applySession(EMPTY_PROGRESS, result('s1', NOW, [position(0, 'first-try'), position(2, 'unresolved')]))
    expect(applySession(once, result('s1', NOW, [position(0, 'revealed')]))).toBe(once)
    expect(Object.keys(once.cards)).toHaveLength(1)
    expect(applySession(EMPTY_PROGRESS, result('l1', NOW, [position(0, 'first-try')], { mode: 'learn' }))).toBe(EMPTY_PROGRESS)
  })

  it('counts completed lines', () => {
    const state = applySessions(EMPTY_PROGRESS, [
      result('a', NOW, [position(0, 'first-try')], { completedLineIds: [line.id] }),
      result('b', NOW + 1, [position(0, 'first-try')], { completedLineIds: [line.id] }),
    ])
    expect(state.lines[`italian-game|${line.id}`]).toEqual({ completions: 2, lastCompletedAt: NOW + 1 })
  })

  it('ingests a real session built by the training session', () => {
    let clock = NOW
    const h = harness({ scope: { kind: 'variation', variationId: PIANISSIMO }, strategy: 'fixed', length: { kind: 'rounds', count: 1 } }, { now: () => clock })
    h.session.start()
    h.play('e4')
    h.reply()
    h.play('a3')
    h.play('Nf3')
    h.reply()
    clock += 30_000
    h.session.end()
    const built = buildSessionResult(h.session.getState(), '')
    const state = applySession(EMPTY_PROGRESS, built)
    const outcomes = Object.values(state.cards).map((card) => card.lastOutcome).sort()
    expect(outcomes).toEqual(['after-retry', 'first-try'])
    expect(built.completedLineIds).toEqual([])
  })
})

describe('learn lessons', () => {
  it('a finished lesson ends on an endpoint round naming its line (the input of recordLesson)', () => {
    const h = harness({ mode: 'learn', scope: { kind: 'variation', variationId: PIANISSIMO }, strategy: 'fixed', lineId: line.id })
    h.session.start()
    for (const ply of line.plies) {
      if (ply.color === 'w') h.play(ply.san)
      else h.reply()
    }
    h.reply()
    const state = h.session.getState()
    expect(state.phase).toBe('completed')
    const ids = state.rounds.filter((round) => round.end === 'endpoint').flatMap((round) => round.endpointLineIds)
    expect(ids).toContain(line.id)
  })
})

describe('mastery', () => {
  it('starts at zero and only counts reviewed positions', () => {
    const scope = { kind: 'variation', variationId: PIANISSIMO } as const
    const empty = scopeMastery(repertoire, scope, {}, NOW)
    expect(empty.total).toBeGreaterThan(0)
    expect(empty).toMatchObject({ seen: 0, mastery: 0, due: 0 })
    const state = applySession(EMPTY_PROGRESS, result('s1', NOW, [position(0, 'first-try'), position(1, 'revealed')]))
    const after = scopeMastery(repertoire, scope, state.cards, NOW)
    expect(after.seen).toBe(2)
    expect(after.learning).toBe(2)
    expect(after.mastery).toBeGreaterThan(0)
    expect(after.mastery).toBeLessThan(0.1)
    // The revealed position is due again after the relearn delay.
    expect(scopeMastery(repertoire, scope, state.cards, NOW + RELEARN_MS).due).toBe(1)
  })

  it('marks a line "due" when one of its positions failed', () => {
    const state = applySession(EMPTY_PROGRESS, result('s1', NOW, [position(0, 'first-try'), position(1, 'hinted')]))
    const view = lineProgress(repertoire, line, state.cards, state.lines, state.learned, NOW)
    expect(view.status).toBe('due')
    expect(lineDecisionKeys(line, 'w').length).toBe(whitePlies.length)
    const fresh = lineProgress(repertoire, line, {}, {}, {}, NOW)
    expect(fresh.status).toBe('new')
  })
})

describe('review queues', () => {
  const cards = (): PositionCard[] => {
    let state = applySession(EMPTY_PROGRESS, result('s1', NOW, [position(0, 'first-try'), position(1, 'revealed'), position(2, 'after-retry', 2)]))
    state = applySession(state, result('s2', NOW + 2 * DAY_MS, [position(3, 'first-try')]))
    return Object.values(state.cards)
  }

  it('orders smart practice: relearn, then overdue, then weak', () => {
    const queue = smartQueue(cards(), NOW + 1.5 * DAY_MS)
    expect(queue.map((entry) => entry.reason)).toEqual(['relearn', 'overdue', 'overdue'])
    expect(queue[0]!.card.key).toBe(whitePlies[1]!.fromKey)
    // Before anything is due, only fragile cards are offered.
    const early = smartQueue(cards(), NOW + 60_000)
    expect(early.map((entry) => entry.reason)).toEqual(['weak'])
    expect(early[0]!.card.key).toBe(whitePlies[2]!.fromKey)
  })

  it('lists recent mistakes that are not solid yet', () => {
    const queue = mistakeQueue(cards())
    expect(queue.map((entry) => entry.card.key).sort()).toEqual([whitePlies[1]!.fromKey, whitePlies[2]!.fromKey].sort())
  })

  it('builds review items only for positions the current repertoire still has', () => {
    const [card] = cards()
    expect(reviewItemOf(card!, repertoire)).toMatchObject({ variationIds: [PIANISSIMO] })
    expect(reviewItemOf({ ...card!, variationIds: ['gone'] }, repertoire)).toBeNull()
    expect(reviewItemOf({ ...card!, key: 'not a key' }, repertoire)).toBeNull()
    const entries = validEntries([{ card: { ...card!, variationIds: ['gone'] }, reason: 'weak' }, { card: card!, reason: 'weak' }], repertoire)
    expect(entries).toHaveLength(1)
  })
})

describe('activity', () => {
  const day = (offset: number): number => NOW + offset * DAY_MS
  const summaries = [-5, -4, -2, -1, 0, 0].map((offset, index) => ({
    id: `s${index}`,
    openingId: 'italian-game',
    mode: 'guided' as const,
    scope: { kind: 'all' as const },
    endedAt: day(offset),
    durationMs: 60_000,
    positions: 4,
    firstTry: 3,
    mistakes: 1,
    hints: 0,
    reveals: 0,
    roundsCompleted: 1,
  }))

  it('computes current and longest streaks over local days', () => {
    expect(streaks(summaries.map((s) => s.endedAt), NOW)).toEqual({ current: 3, longest: 3, activeDays: 5 })
    // Today empty: the streak still counts up to yesterday.
    expect(streaks([day(-1), day(-2)], NOW).current).toBe(2)
    expect(streaks([day(-3)], NOW).current).toBe(0)
  })

  it('buckets daily activity with empty days and totals recall', () => {
    const days = dailyActivity(summaries, 7, NOW)
    expect(days).toHaveLength(7)
    expect(days[6]).toMatchObject({ sessions: 2, positions: 8 })
    expect(days[3]!.sessions).toBe(0)
    const totals = activityTotals(summaries, NOW)
    expect(totals).toMatchObject({ sessions: 6, positions: 24, firstTry: 18, recall: 0.75, currentStreak: 3 })
    expect(recallTrend(summaries, 3)).toHaveLength(3)
  })
})

describe('progress storage and store', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips and ignores corrupt or unknown data', () => {
    const state = applySession(EMPTY_PROGRESS, result('s1', NOW, [position(0, 'first-try')]))
    expect(saveProgress(state)).toBe(true)
    expect(loadProgress()).toEqual(state)
    localStorage.setItem(PROGRESS_KEY, '{bad json')
    expect(loadProgress()).toEqual(EMPTY_PROGRESS)
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ version: 99 }))
    expect(loadProgress()).toEqual(EMPTY_PROGRESS)
  })

  it('migrates the stored session history once', () => {
    saveSessionResult(result('old', NOW, [position(0, 'first-try'), position(1, 'hinted')]))
    expect(localStorage.getItem(SESSION_RESULTS_KEY)).not.toBeNull()
    const migrated = loadProgress()
    expect(migrated.ingested).toEqual(['old'])
    expect(Object.keys(migrated.cards)).toHaveLength(2)
    expect(localStorage.getItem(PROGRESS_KEY)).not.toBeNull()
  })

  it('records sessions and lessons through the store; reset does not re-migrate', () => {
    saveSessionResult(result('old', NOW, [position(0, 'first-try')]))
    const store = useProgressStore.getState()
    store.reload()
    expect(useProgressStore.getState().progress.ingested).toEqual(['old'])
    store.recordSession(result('new', NOW + 1, [position(1, 'first-try')]))
    store.recordLesson('italian-game', [line.id], NOW)
    const progress = useProgressStore.getState().progress
    expect(progress.ingested).toEqual(['old', 'new'])
    expect(progress.learned[`italian-game|${line.id}`]).toBe(NOW)
    expect(loadProgress()).toEqual(progress)
    store.reset()
    store.reload()
    expect(useProgressStore.getState().progress).toEqual(EMPTY_PROGRESS)
  })
})
