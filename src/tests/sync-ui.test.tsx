/** Sync engine in the app (Phase 7.5.4): partitions, upload, pull, offline outbox, settings, UI. */
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import { setCloudPortsForTests } from '@/cloud/cloud.runtime'
import { useLocaleStore } from '@/i18n'
import { ar } from '@/i18n/messages.ar'
import { en } from '@/i18n/messages.en'
import { DAY_MS, EMPTY_PROGRESS, applySessions } from '@/progress'
import { saveProgress } from '@/storage/progress-storage'
import { resetAuthForTests, useAuthStore } from '@/stores/auth.store'
import { resetMigrationForTests } from '@/stores/migration.store'
import { useProgressStore } from '@/stores/progress.store'
import { STAMPS_KEY } from '@/stores/settings-stamps'
import { OUTBOX_KEY, resetSyncForTests, syncNow, useSyncStore } from '@/stores/sync.store'
import { themeStore } from '@/stores/theme.store'
import { FakeCloud } from './helpers/cloud'
import { NOW, position, result } from './helpers/progress'
import { savedGame, storedReview } from './helpers/reviews'
import { reviewStorage } from '@/review/review.store'
import { puzzleProgress } from '@/puzzles/puzzle.progress'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

const t = en.auth.sync
let cloud: FakeCloud

async function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  await act(async () => {
    await useAuthStore.getState().start()
  })
}

async function signIn(email: string) {
  await act(async () => {
    await useAuthStore.getState().signIn(email, 'password-1')
  })
  await settle()
}

async function signOut() {
  await act(async () => {
    await useAuthStore.getState().signOut()
  })
}

async function settle() {
  await act(async () => {
    await syncNow()
  })
}

const train = (id: string, at = NOW) => act(() => useProgressStore.getState().recordSession(result(id, at, [position(0, 'first-try')])))
const userId = () => useAuthStore.getState().user!.id
const sessionIds = () => useProgressStore.getState().progress.sessions.map((session) => session.id)

beforeEach(() => {
  localStorage.clear()
  useLocaleStore.setState({ locale: 'en' })
  themeStore.getState().setTheme('dark')
  localStorage.removeItem(STAMPS_KEY)
  // Guest training already in this browser.
  saveProgress(applySessions(EMPTY_PROGRESS, [result('guest', NOW - DAY_MS, [position(1, 'first-try')])]))
  useProgressStore.getState().reload()
  puzzleProgress.getState().reload()
  cloud = new FakeCloud()
  cloud.addAccount('ana@example.test', 'password-1')
  cloud.addAccount('ben@example.test', 'password-1')
  setCloudPortsForTests(cloud.ports())
  resetAuthForTests()
  resetMigrationForTests()
  resetSyncForTests()
  reviewStorage.resetForTests()
})

afterEach(() => {
  resetSyncForTests()
  setCloudPortsForTests(null)
  resetAuthForTests()
  resetMigrationForTests()
  localStorage.clear()
  useProgressStore.getState().reload()
  puzzleProgress.getState().reload()
  useLocaleStore.setState({ locale: 'en' })
})

describe('session isolation', () => {
  it('gives every account its own local copy and restores the guest data on sign-out', async () => {
    await renderAt('/')
    expect(sessionIds()).toEqual(['guest'])
    await signIn('ana@example.test')
    expect(sessionIds()).toEqual([])
    train('ana-1')
    expect(localStorage.getItem(`cot.progress@${userId()}`)).toContain('ana-1')
    expect(localStorage.getItem('cot.progress')).not.toContain('ana-1')
    await signOut()
    expect(sessionIds()).toEqual(['guest'])
    await signIn('ben@example.test')
    expect(sessionIds()).toEqual([])
  })
})

describe('sync', () => {
  it('uploads training made while signed in', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    train('ana-1')
    expect(useSyncStore.getState().status).toBe('pending')
    await settle()
    expect([...cloud.dataOf('ana@example.test').sessions.keys()]).toEqual(['ana-1'])
    expect(cloud.dataOf('ana@example.test').cards.size).toBe(1)
    expect(useSyncStore.getState()).toMatchObject({ status: 'synced', pendingSessions: 0 })
  })

  it('pulls what another device synced', async () => {
    const other = applySessions(EMPTY_PROGRESS, [result('phone-1', NOW - DAY_MS, [position(2, 'revealed')])])
    const account = cloud.dataOf('ana@example.test')
    for (const session of other.sessions) account.sessions.set(session.id, session)
    for (const card of Object.values(other.cards)) account.cards.set(card.id, card)
    await renderAt('/')
    await signIn('ana@example.test')
    expect(sessionIds()).toEqual(['phone-1'])
    expect(Object.keys(useProgressStore.getState().progress.cards)).toEqual(Object.keys(other.cards))
    // Pulling is not a local change: nothing is uploaded back.
    expect(cloud.uploads).toBe(0)
  })

  it('keeps offline changes in the outbox and uploads them when back online', async () => {
    await renderAt('/account')
    await signIn('ana@example.test')
    cloud.failNext.fetch = 'network'
    train('offline-1')
    await settle()
    expect(useSyncStore.getState()).toMatchObject({ status: 'offline', pendingSessions: 1 })
    expect(JSON.parse(localStorage.getItem(`${OUTBOX_KEY}@${userId()}`)!).sessions).toEqual(['offline-1'])
    expect(screen.getByTestId('sync-status')).toHaveTextContent(t.offline)
    expect(cloud.dataOf('ana@example.test').sessions.size).toBe(0)

    await act(async () => {
      window.dispatchEvent(new Event('online'))
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    await settle()
    expect([...cloud.dataOf('ana@example.test').sessions.keys()]).toEqual(['offline-1'])
    expect(screen.getByTestId('sync-status')).toHaveTextContent(t.synced)
  })

  it('shows a failed upload, keeps the data and recovers with Sync now', async () => {
    await renderAt('/account')
    await signIn('ana@example.test')
    train('s1')
    cloud.failNext.upload = 'unknown'
    await settle()
    expect(screen.getByTestId('sync-status')).toHaveAttribute('data-status', 'error')
    expect(screen.getByText(en.auth.sync.signOutPending)).toBeInTheDocument()
    await act(async () => {
      within(screen.getByTestId('sync-status')).getByRole('button', { name: t.now }).click()
      await syncNow()
    })
    expect(cloud.dataOf('ana@example.test').sessions.has('s1')).toBe(true)
    expect(screen.getByTestId('sync-status')).toHaveAttribute('data-status', 'synced')
  })

  it('applies newer account settings and uploads newer local ones', async () => {
    const account = cloud.dataOf('ana@example.test')
    account.settings = { theme: 'light' }
    account.settingsStamps = { theme: Date.now() + 1000 }
    await renderAt('/')
    await signIn('ana@example.test')
    expect(themeStore.getState().theme).toBe('light')
    expect(cloud.uploads).toBe(0)
    act(() => useLocaleStore.getState().setLocale('ar'))
    await settle()
    expect(account.settings).toEqual({ theme: 'light', locale: 'ar' })
    expect(account.settingsStamps.locale).toBeGreaterThan(0)
  })

  it('stops for guests and never uploads guest training', async () => {
    await renderAt('/')
    expect(useSyncStore.getState().status).toBe('off')
    await signIn('ana@example.test')
    await signOut()
    expect(useSyncStore.getState().status).toBe('off')
    train('guest-2')
    await settle()
    expect(cloud.dataOf('ana@example.test').sessions.size).toBe(0)
  })

  it('speaks Arabic', async () => {
    useLocaleStore.setState({ locale: 'ar' })
    await renderAt('/account')
    await signIn('ana@example.test')
    expect(screen.getByTestId('sync-status')).toHaveTextContent(ar.auth.sync.synced)
  })
})

describe('reviewed games', () => {
  it('shows a game reviewed on another device in the Analysis list', async () => {
    const account = cloud.dataOf('ana@example.test')
    const game = savedGame('phone1', NOW - DAY_MS)
    const review = storedReview('phone1', NOW - DAY_MS, 77)
    account.games.set(game.gameKey, game)
    account.reviews.set(review.cacheKey, review)
    await renderAt('/analysis')
    expect(screen.queryByTestId('saved-games')).not.toBeInTheDocument()
    await signIn('ana@example.test')
    const list = await screen.findByTestId('saved-games')
    expect(list).toHaveTextContent('rival')
    expect(list).toHaveTextContent('77')
    // Signing out hides the account's games again.
    await signOut()
    await waitFor(() => expect(screen.queryByTestId('saved-games')).not.toBeInTheDocument())
  })

  it('uploads a game reviewed here', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    await act(async () => {
      await reviewStorage.putReview(storedReview('here1', NOW).cacheKey, storedReview('here1', NOW).result)
      await reviewStorage.putGame(savedGame('here1', NOW))
    })
    expect(useSyncStore.getState().status).toBe('pending')
    await settle()
    const account = cloud.dataOf('ana@example.test')
    expect([...account.games.keys()]).toEqual(['lichess:here1'])
    expect(account.reviews.size).toBe(1)
  })
})

describe('puzzle results', () => {
  const records = () => puzzleProgress.getState().records

  it('uploads a puzzle solved while signed in', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    act(() => puzzleProgress.getState().record('abc12', 'failed', NOW))
    expect(useSyncStore.getState().status).toBe('pending')
    await settle()
    act(() => puzzleProgress.getState().record('abc12', 'solved', NOW + 60_000))
    await settle()
    expect(cloud.dataOf('ana@example.test').puzzles.get('abc12')).toEqual({ first: 'failed', at: NOW, solvedAt: NOW + 60_000 })
    expect(useSyncStore.getState().status).toBe('synced')
  })

  it('pulls results from another device into the account only, never into the guest copy', async () => {
    act(() => puzzleProgress.getState().record('guest1', 'solved', NOW))
    cloud.dataOf('ana@example.test').puzzles.set('phone1', { first: 'solved', at: NOW - DAY_MS, solvedAt: NOW - DAY_MS })
    await renderAt('/')
    await signIn('ana@example.test')
    expect(records()).toEqual({ phone1: { first: 'solved', at: NOW - DAY_MS, solvedAt: NOW - DAY_MS } })
    expect(puzzleProgress.getState().results).toEqual({ phone1: 'solved' })
    // Pulling is not a local change, and the guest's result never reaches the account.
    expect(cloud.uploads).toBe(0)
    expect(cloud.dataOf('ana@example.test').puzzles.has('guest1')).toBe(false)
    await signOut()
    expect(Object.keys(records())).toEqual(['guest1'])
  })
  it('keeps syncing everything else when the server has no puzzle table yet', async () => {
    cloud.noPuzzleTable = true
    await renderAt('/')
    await signIn('ana@example.test')
    act(() => puzzleProgress.getState().record('abc12', 'solved', NOW))
    train('ana-1')
    await settle()
    expect(useSyncStore.getState().status).toBe('synced')
    expect([...cloud.dataOf('ana@example.test').sessions.keys()]).toEqual(['ana-1'])
    expect(Object.keys(records())).toEqual(['abc12'])
    // Once the table exists, the next round uploads what waited on this device.
    cloud.noPuzzleTable = false
    await settle()
    expect(cloud.dataOf('ana@example.test').puzzles.has('abc12')).toBe(true)
  })
})
