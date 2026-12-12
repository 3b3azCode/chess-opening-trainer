// @vitest-environment node
/**
 * Two devices syncing one account through a real PostgreSQL (PGlite) with every migration and
 * RLS (Phase 7.5.4). A "device" is its local copy of the account plus its setting stamps; a sync
 * round is the same pull / push / settings merge the sync store runs.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import type { DataPort } from '@/cloud/auth.port'
import type { SyncedSettings } from '@/cloud/migration'
import { planIsEmpty } from '@/cloud/migration'
import type { SettingStamps } from '@/cloud/sync'
import { dropProgressBefore, hasKeys, mergeSettings, pullProgress, pushPlan } from '@/cloud/sync'
import { DAY_MS, EMPTY_PROGRESS, applySession } from '@/progress'
import type { ProgressState } from '@/progress/progress.types'
import type { TestDatabase } from './helpers/database'
import { createTestDatabase } from './helpers/database'
import { pgliteData } from './helpers/pglite-data'
import { NOW, line, position, result } from './helpers/progress'

interface Device {
  progress: ProgressState
  settings: SyncedSettings
  stamps: SettingStamps
}

const device = (): Device => ({ progress: EMPTY_PROGRESS, settings: { theme: 'dark', locale: 'en', sound: true, backdrop: true }, stamps: {} })

async function syncRound(data: DataPort, userId: string, d: Device): Promise<void> {
  const remote = await data.fetchRemote(userId)
  if (!remote.ok) throw new Error(remote.error)
  d.progress = pullProgress(d.progress, remote.value)
  const plan = pushPlan(d.progress, remote.value)
  if (!planIsEmpty(plan)) {
    const uploaded = await data.upload(userId, plan)
    if (!uploaded.ok) throw new Error(uploaded.error)
  }
  const merged = mergeSettings(d.settings, d.stamps, remote.value.settings, remote.value.settingsStamps)
  d.settings = { ...d.settings, ...merged.apply }
  d.stamps = merged.stamps
  if (hasKeys(merged.push)) {
    const pushed = await data.pushSettings(userId, merged.push, merged.pushStamps)
    if (!pushed.ok) throw new Error(pushed.error)
  }
}

const train = (d: Device, id: string, at: number, index: number, completes = false): void => {
  d.progress = applySession(d.progress, result(id, at, [position(index, 'first-try')], completes ? { completedLineIds: [line.id] } : {}))
}

let t: TestDatabase
let data: DataPort
let ana: string
let ben: string

beforeEach(async () => {
  t = await createTestDatabase()
  data = pgliteData(t)
  ana = await t.createUser('ana@example.test')
  ben = await t.createUser('ben@example.test')
}, 60_000)

describe('two devices, one account', () => {
  it('converge: each sees the other’s sessions, cards and lines', async () => {
    const laptop = device()
    const phone = device()
    train(laptop, 'l1', NOW - 2 * DAY_MS, 0, true)
    await syncRound(data, ana, laptop)
    train(phone, 'p1', NOW - DAY_MS, 1, true)
    await syncRound(data, ana, phone)
    await syncRound(data, ana, laptop)
    for (const d of [laptop, phone]) {
      expect(d.progress.sessions.map((session) => session.id)).toEqual(['l1', 'p1'])
      expect(Object.keys(d.progress.cards)).toHaveLength(2)
      expect(d.progress.lines[`italian-game|${line.id}`]?.completions).toBe(1)
    }
    const [row] = await t.asOwner<{ sessions: number; cards: number }>(
      `select (select count(*)::int from public.training_sessions where user_id = $1) as sessions, (select count(*)::int from public.position_cards where user_id = $1) as cards`,
      [ana],
    )
    expect(row).toEqual({ sessions: 2, cards: 2 })
  })

  it('keeps offline work from both devices (no last-writer-wins loss)', async () => {
    const laptop = device()
    const phone = device()
    await syncRound(data, ana, laptop)
    await syncRound(data, ana, phone)
    // Both train while offline, the same position included.
    train(laptop, 'l1', NOW - 2 * DAY_MS, 0)
    train(laptop, 'l2', NOW - DAY_MS, 0)
    train(phone, 'p1', NOW - DAY_MS / 2, 0)
    await syncRound(data, ana, phone)
    await syncRound(data, ana, laptop)
    await syncRound(data, ana, phone)
    expect(phone.progress.sessions.map((session) => session.id).sort()).toEqual(['l1', 'l2', 'p1'])
    // The laptop's card (2 reviews) beats the phone's (1 review) on both devices and on the server.
    const id = Object.keys(laptop.progress.cards)[0]!
    expect(phone.progress.cards[id]?.stats.reviews).toBe(2)
    const [row] = await t.asOwner<{ reviews: number }>('select reviews from public.position_cards where user_id = $1 and card_id = $2', [ana, id])
    expect(row?.reviews).toBe(2)
  })

  it('syncs settings with the newest change per field', async () => {
    const laptop = device()
    const phone = device()
    laptop.settings = { ...laptop.settings, theme: 'light' }
    laptop.stamps = { theme: 100 }
    await syncRound(data, ana, laptop)
    phone.settings = { ...phone.settings, locale: 'ar' }
    phone.stamps = { locale: 200 }
    await syncRound(data, ana, phone)
    expect(phone.settings.theme).toBe('light')
    // An older change from the laptop does not overwrite the phone's newer language.
    laptop.settings = { ...laptop.settings, locale: 'en' }
    laptop.stamps = { ...laptop.stamps, locale: 150 }
    await syncRound(data, ana, laptop)
    expect(laptop.settings.locale).toBe('ar')
    const [row] = await t.asOwner<{ settings: unknown }>('select settings from public.user_settings where user_id = $1', [ana])
    expect(row?.settings).toEqual({ theme: 'light', locale: 'ar' })
  })

  it('is a no-op when already in sync', async () => {
    const laptop = device()
    train(laptop, 'l1', NOW, 0)
    await syncRound(data, ana, laptop)
    const before = laptop.progress
    const remote = await data.fetchRemote(ana)
    expect(remote.ok && pullProgress(before, remote.value)).toBe(before)
    expect(remote.ok && planIsEmpty(pushPlan(before, remote.value))).toBe(true)
  })
})

describe('progress reset', () => {
  it('removes only the caller’s training, keeps games, usernames and settings, and tells other devices', async () => {
    const laptop = device()
    const other = device()
    laptop.settings = { ...laptop.settings, theme: 'light' }
    laptop.stamps = { theme: 100 }
    train(laptop, 'l1', NOW, 0, true)
    await syncRound(data, ana, laptop)
    train(other, 'b1', NOW, 0)
    await syncRound(data, ben, other)
    await t.asUser(ana, "insert into public.chess_accounts (user_id, provider, username) values ($1, 'lichess', 'ana_plays')", [ana])

    expect((await data.resetProgress(ana, NOW + 1)).ok).toBe(true)
    const remote = await data.fetchRemote(ana)
    if (!remote.ok) throw new Error(remote.error)
    expect(remote.value).toMatchObject({ sessions: [], cards: {}, lines: {}, progressResetAt: NOW + 1, settings: { theme: 'light' }, chess: { lichess: 'ana_plays' } })
    expect(dropProgressBefore(laptop.progress, NOW + 1)).toMatchObject({ sessions: [], cards: {}, lines: {} })

    // An older reset never replaces a newer one, and another account cannot be reset.
    await data.resetProgress(ana, NOW - 5)
    const again = await data.fetchRemote(ana)
    expect(again.ok && again.value.progressResetAt).toBe(NOW + 1)
    await t.asUser(ana, 'delete from public.training_sessions where user_id = $1', [ben])
    const bens = await data.fetchRemote(ben)
    expect(bens.ok && bens.value.sessions.map((session) => session.id)).toEqual(['b1'])
  })
})

describe('isolation', () => {
  it('never mixes two accounts', async () => {
    const shared = device()
    train(shared, 'a1', NOW, 0)
    await syncRound(data, ana, shared)
    const bens = device()
    await syncRound(data, ben, bens)
    expect(bens.progress.sessions).toEqual([])
    await t.asUser(ben, `select public.merge_user_settings('{"theme":"light"}', '{"theme":999}')`)
    const [row] = await t.asOwner<{ count: number }>('select count(*)::int as count from public.user_settings where user_id = $1', [ana])
    expect(row?.count).toBe(0)
  })

  it('refuses merge_user_settings to anon and bad input', async () => {
    await expect(t.asAnon(`select public.merge_user_settings('{}', '{}')`)).rejects.toThrow(/permission denied/)
    await expect(t.asUser(ana, `select public.merge_user_settings('{"theme":"light"}', '{}')`)).rejects.toThrow(/numeric stamp/)
  })
})
