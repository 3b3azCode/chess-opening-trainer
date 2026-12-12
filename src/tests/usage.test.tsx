/** Daily usage of signed-in accounts (Phase 10.1): counting, visits, uploads and who is never recorded. */
import { act, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import { setCloudPortsForTests } from '@/cloud/cloud.runtime'
import { VISIT_GAP_MS, addUsage, addVisit, confirmRows, newUsageLog, parseUsage, unsentRows } from '@/cloud/usage'
import { useLocaleStore } from '@/i18n'
import { resetAuthForTests, useAuthStore } from '@/stores/auth.store'
import { USAGE_DELAY_MS, USAGE_KEY, recordUsageOnce } from '@/stores/usage'
import { FakeCloud } from './helpers/cloud'

beforeAll(preloadAppRoutes)

const NOW = new Date(2026, 11, 12, 15, 0).getTime()
const DAY = 86_400_000
const DEVICE = 'device-1'

describe('usage log', () => {
  it('counts a visit after a break or on a new day, not on every reload', () => {
    let log = addVisit(newUsageLog(DEVICE), NOW)
    expect(addVisit(log, NOW + 60_000)).toBe(log)
    log = addVisit(log, NOW + VISIT_GAP_MS)
    expect(log.days['2026-12-12']?.visits).toBe(2)
    const midnight = new Date(2026, 11, 13, 0, 0).getTime()
    log = addVisit({ ...log, lastVisitAt: midnight - 1000 }, midnight + 1000)
    expect(log.days['2026-12-13']?.visits).toBe(1)
  })

  it('sends running totals until they are confirmed, and keeps what came in between', () => {
    let log = addUsage(newUsageLog(DEVICE), 'openings', NOW)
    const rows = unsentRows(log)
    expect(rows).toEqual([{ day: '2026-12-12', device: DEVICE, visits: 0, openings: 1, trainings: 0, games: 0, analyses: 0 }])
    log = addUsage(log, 'games', NOW)
    log = confirmRows(log, rows, NOW)
    expect(unsentRows(log)).toMatchObject([{ openings: 1, games: 1 }])
    log = confirmRows(log, unsentRows(log), NOW)
    expect(unsentRows(log)).toEqual([])
  })

  it('forgets confirmed old days but never unsent ones', () => {
    const old = addUsage(newUsageLog(DEVICE), 'games', NOW - 20 * DAY)
    expect(Object.keys(confirmRows(old, [], NOW).days)).toHaveLength(1)
    expect(Object.keys(confirmRows(old, unsentRows(old), NOW).days)).toHaveLength(0)
  })

  it('treats damaged storage as missing', () => {
    for (const raw of [null, '{oops', '{"version":2}', '{"version":1,"device":"<x>"}']) expect(parseUsage(raw)).toBeNull()
    const log = addVisit(newUsageLog(DEVICE), NOW)
    expect(parseUsage(JSON.stringify(log))).toEqual(log)
  })
})

describe('recording in the app', () => {
  let cloud: FakeCloud
  let userId: string

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true })
    localStorage.clear()
    useLocaleStore.setState({ locale: 'en' })
    cloud = new FakeCloud()
    userId = cloud.addAccount('ana@example.test', 'password-1')
    setCloudPortsForTests(cloud.ports())
    resetAuthForTests()
  })
  afterEach(() => {
    setCloudPortsForTests(null)
    resetAuthForTests()
    vi.useRealTimers()
  })

  const open = async (path: string) => {
    const view = render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    )
    await act(() => useAuthStore.getState().start())
    return view
  }
  const signIn = () => act(async () => void (await useAuthStore.getState().signIn('ana@example.test', 'password-1')))
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  const received = () => [...cloud.usage.values()]

  it('records nothing for a visitor and nothing in a guest-only installation', async () => {
    const visitor = await open('/openings/italian-game')
    recordUsageOnce({}, 'games')
    await wait(USAGE_DELAY_MS * 2)
    visitor.unmount()
    setCloudPortsForTests(null)
    resetAuthForTests()
    await open('/openings/italian-game')
    await wait(USAGE_DELAY_MS * 2)
    expect(received()).toEqual([])
    expect(Object.keys(localStorage).filter((key) => key.startsWith(USAGE_KEY))).toEqual([])
  })

  it('uploads the visit and each action of a signed-in account once', async () => {
    cloud.current = { id: userId, email: 'ana@example.test', emailConfirmed: true }
    await open('/openings/italian-game')
    const game = {}
    recordUsageOnce(game, 'games')
    recordUsageOnce(game, 'games')
    await wait(USAGE_DELAY_MS + 100)
    expect(received()).toMatchObject([{ day: '2026-12-12', visits: 1, openings: 1, games: 1, trainings: 0, analyses: 0 }])
  })

  it('keeps the numbers while offline and sends them later', async () => {
    cloud.failNext.usage = 'network'
    await open('/')
    await signIn()
    await wait(USAGE_DELAY_MS + 100)
    expect(received()).toEqual([])
    await act(async () => void window.dispatchEvent(new Event('online')))
    await wait(USAGE_DELAY_MS + 100)
    expect(received()).toMatchObject([{ visits: 1 }])
  })

  it('does not disturb the app when the database has no usage function yet', async () => {
    cloud.failNext.usage = 'unknown'
    await open('/')
    await signIn()
    await wait(USAGE_DELAY_MS + 100)
    expect(useAuthStore.getState().status).toBe('signed-in')
    expect(localStorage.getItem(`${USAGE_KEY}@${userId}`)).toContain('visits')
  })
})
