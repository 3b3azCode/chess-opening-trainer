/** Sync rules (Phase 7.5.4): pull merge of progress and newest-per-field settings. */
import { describe, expect, it } from 'vitest'
import type { RemoteData } from '@/cloud/migration'
import { mergeSettings, pullProgress, pushPlan } from '@/cloud/sync'
import { DAY_MS, EMPTY_PROGRESS, applySessions, recordLessonLine } from '@/progress'
import type { PositionCard } from '@/progress/progress.types'
import { NOW, line, position, result } from './helpers/progress'

const LINE = `italian-game|${line.id}`

/** The account as another device left it. */
const otherDevice = applySessions(EMPTY_PROGRESS, [
  result('b1', NOW - 3 * DAY_MS, [position(0, 'first-try'), position(1, 'first-try')], { completedLineIds: [line.id] }),
  result('b2', NOW - 2 * DAY_MS, [position(0, 'first-try')], { completedLineIds: [line.id] }),
])

const remoteOf = (state: typeof otherDevice, extra: Partial<RemoteData> = {}): RemoteData => ({
  sessionIds: new Set(state.sessions.map((session) => session.id)),
  sessions: state.sessions,
  cards: state.cards,
  lines: Object.fromEntries(Object.entries(state.lines).map(([key, value]) => [key, { completions: value.completions, lastCompletedAt: value.lastCompletedAt, learnedAt: state.learned[key] ?? null }])),
  settings: {},
  settingsStamps: {},
  chess: {},
  ...extra,
})

describe('pullProgress', () => {
  it('brings the Learn stage (first read in the explorer) to the other device and uploads this one', () => {
    const remote = remoteOf(otherDevice)
    const withRead = { ...remote, lines: { ...remote.lines, [LINE]: { ...remote.lines[LINE]!, exploredAt: NOW - DAY_MS } } }
    expect(pullProgress(EMPTY_PROGRESS, withRead).explored).toEqual({ [LINE]: NOW - DAY_MS })
    // This device read it earlier: the earlier time is kept here and uploaded.
    const local = { ...EMPTY_PROGRESS, explored: { [LINE]: NOW - 5 * DAY_MS } }
    expect(pullProgress(local, withRead).explored[LINE]).toBe(NOW - 5 * DAY_MS)
    expect(pushPlan(local, withRead).lines.find((entry) => entry.key === LINE)?.line.exploredAt).toBe(NOW - 5 * DAY_MS)
  })

  it('fills an empty device with the account', () => {
    const pulled = pullProgress(EMPTY_PROGRESS, remoteOf(otherDevice))
    expect(pulled.sessions.map((session) => session.id)).toEqual(['b1', 'b2'])
    expect(pulled.cards).toEqual(otherDevice.cards)
    expect(pulled.lines[LINE]).toEqual({ completions: 2, lastCompletedAt: NOW - 2 * DAY_MS })
    expect(pushPlan(pulled, remoteOf(otherDevice))).toMatchObject({ sessions: [], cards: [], lines: [] })
  })

  it('returns the same object when nothing is new', () => {
    expect(pullProgress(otherDevice, remoteOf(otherDevice))).toBe(otherDevice)
  })

  it('merges two histories without losing either side', () => {
    // This device trained offline: a session of its own and a lesson.
    const here = recordLessonLine(applySessions(EMPTY_PROGRESS, [result('a1', NOW - DAY_MS, [position(2, 'revealed')])]), 'italian-game', line.id, NOW - DAY_MS)
    const pulled = pullProgress(here, remoteOf(otherDevice))
    expect(pulled.sessions.map((session) => session.id)).toEqual(['b1', 'b2', 'a1'])
    expect(Object.keys(pulled.cards).sort()).toEqual(Object.keys({ ...otherDevice.cards, ...here.cards }).sort())
    expect(pulled.lines[LINE]?.completions).toBe(2)
    expect(pulled.learned[LINE]).toBe(NOW - DAY_MS)
    // Push: only this device's session, card and lesson.
    const plan = pushPlan(pulled, remoteOf(otherDevice))
    expect(plan.sessions.map((session) => session.id)).toEqual(['a1'])
    expect(plan.cards.map((card) => card.id)).toEqual(Object.keys(here.cards))
    expect(plan.lines).toEqual([{ key: LINE, line: { completions: 2, lastCompletedAt: NOW - 2 * DAY_MS, learnedAt: NOW - DAY_MS } }])
  })

  it('keeps the further-along card on either side', () => {
    const card = Object.values(otherDevice.cards).find((item) => item.stats.reviews === 2)!
    const behind: PositionCard = { ...card, stats: { ...card.stats, reviews: 1 }, srs: { ...card.srs, lastReviewedAt: NOW } }
    const here = { ...EMPTY_PROGRESS, cards: { [card.id]: behind } }
    expect(pullProgress(here, remoteOf(otherDevice)).cards[card.id]).toBe(card)
    const ahead: PositionCard = { ...card, stats: { ...card.stats, reviews: 5 } }
    expect(pullProgress({ ...EMPTY_PROGRESS, cards: { [card.id]: ahead } }, remoteOf(otherDevice)).cards[card.id]).toBe(ahead)
  })
})

describe('mergeSettings', () => {
  it('takes the newer side per field and uploads only this device’s newer changes', () => {
    const merged = mergeSettings({ theme: 'light', locale: 'ar', sound: true, backdrop: true }, { theme: 300, locale: 100 }, { theme: 'dark', locale: 'en', sound: false }, { theme: 200, locale: 200, sound: 50 })
    expect(merged.apply).toEqual({ locale: 'en', sound: false })
    expect(merged.push).toEqual({ theme: 'light' })
    expect(merged.pushStamps).toEqual({ theme: 300 })
    expect(merged.stamps).toEqual({ theme: 300, locale: 200, sound: 50 })
  })

  it('never uploads a setting this device never changed', () => {
    const merged = mergeSettings({ theme: 'dark', locale: 'en', sound: true, backdrop: true }, {}, {}, {})
    expect(merged.push).toEqual({})
    expect(merged.apply).toEqual({})
  })

  it('does not re-apply a value the device already has', () => {
    expect(mergeSettings({ theme: 'dark' }, {}, { theme: 'dark' }, { theme: 5 }).apply).toEqual({})
  })
})
