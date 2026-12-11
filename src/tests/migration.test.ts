/** Migration planner (Phase 7.5.3): merge rules, idempotency, settings gaps, fingerprints. */
import { describe, expect, it } from 'vitest'
import type { LocalData, RemoteData } from '@/cloud/migration'
import { hasLocalProgress, localFingerprint, mergeCard, mergeLine, planIsEmpty, planMigration, summarizeLocal, verifyMigration } from '@/cloud/migration'
import { DAY_MS, EMPTY_PROGRESS, applySessions, recordLessonLine } from '@/progress'
import type { PositionCard } from '@/progress/progress.types'
import { NOW, line, position, result } from './helpers/progress'

const progress = () =>
  recordLessonLine(
    applySessions(EMPTY_PROGRESS, [
      result('s1', NOW - 2 * DAY_MS, [position(0, 'first-try'), position(1, 'revealed')], { completedLineIds: [line.id] }),
      result('s2', NOW - DAY_MS, [position(0, 'first-try'), position(2, 'after-retry', 1)]),
    ]),
    'italian-game',
    line.id,
    NOW - DAY_MS,
  )

const local = (overrides: Partial<LocalData> = {}): LocalData => ({
  progress: progress(),
  settings: { theme: 'light', locale: 'ar', sound: false, backdrop: true },
  chess: { lichess: 'guest_player' },
  ...overrides,
})

const EMPTY_REMOTE: RemoteData = { sessionIds: new Set(), sessions: [], cards: {}, lines: {}, settings: {}, settingsStamps: {}, chess: {} }

/** The account after applying a plan with the same rules as the database functions. */
function apply(remote: RemoteData, plan: ReturnType<typeof planMigration>): RemoteData {
  const cards = { ...remote.cards }
  for (const card of plan.cards) cards[card.id] = mergeCard(card, cards[card.id])
  const lines = { ...remote.lines }
  for (const { key, line: value } of plan.lines) lines[key] = mergeLine(value, lines[key])
  const chess = { ...remote.chess }
  for (const { provider, username } of plan.chess) chess[provider] ??= username
  return {
    ...remote,
    sessionIds: new Set([...remote.sessionIds, ...plan.sessions.map((session) => session.id)]),
    cards,
    lines,
    settings: { ...plan.settings, ...remote.settings },
    chess,
  }
}

const withReviews = (card: PositionCard, reviews: number, lastReviewedAt: number): PositionCard => ({
  ...card,
  stats: { ...card.stats, reviews },
  srs: { ...card.srs, lastReviewedAt },
})

describe('migration plan', () => {
  it('summarizes the local data and uploads everything into an empty account', () => {
    const data = local()
    expect(hasLocalProgress(data)).toBe(true)
    expect(summarizeLocal(data)).toEqual({ sessions: 2, positions: 3, lines: 1, settings: 4, chess: 1 })
    const plan = planMigration(data, EMPTY_REMOTE)
    expect(plan.sessions.map((session) => session.id)).toEqual(['s1', 's2'])
    expect(plan.cards).toHaveLength(3)
    expect(plan.lines).toEqual([{ key: `italian-game|${line.id}`, line: { completions: 1, lastCompletedAt: NOW - 2 * DAY_MS, learnedAt: NOW - DAY_MS } }])
    expect(plan.settings).toEqual({ theme: 'light', locale: 'ar', sound: false, backdrop: true })
    expect(plan.chess).toEqual([{ provider: 'lichess', username: 'guest_player' }])
    expect(verifyMigration(plan, apply(EMPTY_REMOTE, plan))).toEqual({ ok: true, missing: 0 })
  })

  it('is idempotent: a second run has nothing to upload', () => {
    const data = local()
    const after = apply(EMPTY_REMOTE, planMigration(data, EMPTY_REMOTE))
    expect(planIsEmpty(planMigration(data, after))).toBe(true)
  })

  it('never replaces a card the account knows better, and replaces an older one', () => {
    const data = local()
    const card = Object.values(data.progress.cards)[0]!
    const better = withReviews(card, card.stats.reviews + 3, card.srs.lastReviewedAt + 1)
    const older = withReviews(card, card.stats.reviews, card.srs.lastReviewedAt - 1)
    expect(planMigration(data, { ...EMPTY_REMOTE, cards: { [card.id]: better } }).cards.map((item) => item.id)).not.toContain(card.id)
    expect(planMigration(data, { ...EMPTY_REMOTE, cards: { [card.id]: older } }).cards.map((item) => item.id)).toContain(card.id)
    // Full tie: the account's copy stays, no write.
    expect(planMigration(data, { ...EMPTY_REMOTE, cards: { [card.id]: { ...card } } }).cards.map((item) => item.id)).not.toContain(card.id)
    expect(mergeCard(card, better)).toBe(better)
  })

  it('merges line counters upwards only', () => {
    expect(mergeLine({ completions: 1, lastCompletedAt: 5, learnedAt: null }, { completions: 3, lastCompletedAt: 2, learnedAt: 9 })).toEqual({ completions: 3, lastCompletedAt: 5, learnedAt: 9 })
    const data = local()
    const key = `italian-game|${line.id}`
    const ahead = { completions: 9, lastCompletedAt: NOW, learnedAt: NOW }
    expect(planMigration(data, { ...EMPTY_REMOTE, lines: { [key]: ahead } }).lines).toEqual([])
  })

  it('adds only missing settings and usernames, never overwriting the account', () => {
    const plan = planMigration(local(), { ...EMPTY_REMOTE, settings: { theme: 'dark', locale: 'en' }, chess: { lichess: 'account_name' } })
    expect(plan.settings).toEqual({ sound: false, backdrop: true })
    expect(plan.chess).toEqual([])
    expect(planMigration(local({ chess: { chesscom: 'bad name!' } }), EMPTY_REMOTE).chess).toEqual([])
  })

  it('does not offer settings alone', () => {
    expect(hasLocalProgress(local({ progress: EMPTY_PROGRESS }))).toBe(false)
  })

  it('changes the fingerprint when new guest progress appears', () => {
    const before = localFingerprint(progress())
    expect(localFingerprint(progress())).toBe(before)
    const more = applySessions(progress(), [result('s3', NOW, [position(3, 'first-try')])])
    expect(localFingerprint(more)).not.toBe(before)
  })

  it('reports records missing after an upload', () => {
    const plan = planMigration(local(), EMPTY_REMOTE)
    expect(verifyMigration(plan, EMPTY_REMOTE).ok).toBe(false)
    expect(verifyMigration(plan, EMPTY_REMOTE).missing).toBe(2 + 3 + 1 + 1)
  })
})
