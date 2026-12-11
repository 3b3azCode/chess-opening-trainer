/** Consent-based import UI (Phase 7.5.3): offer, import, not now, keep separate, errors, accounts. */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
import { MIGRATION_KEY, resetMigrationForTests, useMigrationStore } from '@/stores/migration.store'
import { useProgressStore } from '@/stores/progress.store'
import { FakeCloud } from './helpers/cloud'
import { savedGame, storedReview } from './helpers/reviews'
import { reviewStorage } from '@/review/review.store'
import { syncNow } from '@/stores/sync.store'
import { NOW, position, result } from './helpers/progress'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

const t = en.auth.migration

const guestProgress = () =>
  applySessions(EMPTY_PROGRESS, [
    result('g1', NOW - 2 * DAY_MS, [position(0, 'first-try'), position(1, 'revealed')]),
    result('g2', NOW - DAY_MS, [position(0, 'first-try')]),
  ])

let cloud: FakeCloud

async function renderAt(path: string) {
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  await act(async () => {
    await useAuthStore.getState().start()
  })
  return view
}

async function signIn(email: string) {
  await act(async () => {
    await useAuthStore.getState().signIn(email, 'password-1')
  })
}

async function signOut() {
  await act(async () => {
    await useAuthStore.getState().signOut()
  })
}

const dialog = () => screen.queryByTestId('migration-dialog')

beforeEach(() => {
  localStorage.clear()
  useLocaleStore.setState({ locale: 'en' })
  saveProgress(guestProgress())
  useProgressStore.getState().reload()
  cloud = new FakeCloud()
  cloud.addAccount('ana@example.test', 'password-1')
  cloud.addAccount('ben@example.test', 'password-1')
  setCloudPortsForTests(cloud.ports())
  resetAuthForTests()
  resetMigrationForTests()
  reviewStorage.resetForTests()
})

afterEach(() => {
  setCloudPortsForTests(null)
  resetAuthForTests()
  resetMigrationForTests()
  localStorage.clear()
  useProgressStore.getState().reload()
  useLocaleStore.setState({ locale: 'en' })
})

describe('import offer', () => {
  it('never appears for guests or when the browser has no progress', async () => {
    await renderAt('/')
    expect(dialog()).not.toBeInTheDocument()
    localStorage.clear()
    useProgressStore.getState().reload()
    await signIn('ana@example.test')
    expect(dialog()).not.toBeInTheDocument()
    expect(cloud.uploads).toBe(0)
  })

  it('asks after sign-in with real counts and imports only on consent', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    const offer = await screen.findByTestId('migration-dialog')
    expect(within(offer).getByTestId('migration-summary')).toHaveTextContent(t.sessions(2))
    expect(within(offer).getByTestId('migration-summary')).toHaveTextContent(t.positions(2))
    expect(cloud.uploads).toBe(0)

    const before = localStorage.getItem('cot.progress')
    fireEvent.click(within(offer).getByRole('button', { name: t.import }))
    expect(await screen.findByText(t.doneTitle)).toBeInTheDocument()
    const account = cloud.dataOf('ana@example.test')
    expect([...account.sessions.keys()].sort()).toEqual(['g1', 'g2'])
    expect(account.cards.size).toBe(2)
    expect(account.settings).toMatchObject({ theme: 'dark', locale: 'en' })
    // The guest data in this browser was not changed or deleted.
    expect(localStorage.getItem('cot.progress')).toBe(before)

    fireEvent.click(screen.getByRole('button', { name: t.close }))
    expect(dialog()).not.toBeInTheDocument()

    // Same account and data next time: no question, no upload.
    await signOut()
    await signIn('ana@example.test')
    expect(dialog()).not.toBeInTheDocument()
    expect(cloud.uploads).toBe(1)
  })

  it('"Not now" asks again at the next sign-in; "Keep separate" does not', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    fireEvent.click(within(await screen.findByTestId('migration-dialog')).getByRole('button', { name: t.notNow }))
    expect(dialog()).not.toBeInTheDocument()
    await signOut()
    await signIn('ana@example.test')
    fireEvent.click(within(await screen.findByTestId('migration-dialog')).getByRole('button', { name: t.keepSeparate }))
    expect(JSON.parse(localStorage.getItem(MIGRATION_KEY)!)[useAuthStore.getState().user!.id]).toMatchObject({ state: 'declined' })
    await signOut()
    await signIn('ana@example.test')
    expect(dialog()).not.toBeInTheDocument()
    expect(cloud.uploads).toBe(0)
  })

  it('asks every account separately', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    fireEvent.click(within(await screen.findByTestId('migration-dialog')).getByRole('button', { name: t.import }))
    await screen.findByText(t.doneTitle)
    fireEvent.click(screen.getByRole('button', { name: t.close }))
    await signOut()
    await signIn('ben@example.test')
    expect(await screen.findByTestId('migration-dialog')).toHaveTextContent(t.body('ben@example.test'))
    expect(cloud.dataOf('ben@example.test').sessions.size).toBe(0)
  })

  it('offers again when new guest progress appears after an import', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    fireEvent.click(within(await screen.findByTestId('migration-dialog')).getByRole('button', { name: t.import }))
    await screen.findByText(t.doneTitle)
    fireEvent.click(screen.getByRole('button', { name: t.close }))
    await signOut()
    act(() => useProgressStore.getState().recordSession(result('g3', NOW, [position(2, 'first-try')])))
    await signIn('ana@example.test')
    fireEvent.click(within(await screen.findByTestId('migration-dialog')).getByRole('button', { name: t.import }))
    await screen.findByText(t.doneTitle)
    // Only the new session and its position were uploaded; nothing was duplicated.
    expect(screen.getByText(t.doneBody(1, 1, 0))).toBeInTheDocument()
    expect([...cloud.dataOf('ana@example.test').sessions.keys()].sort()).toEqual(['g1', 'g2', 'g3'])
  })

  it('keeps the data and offers a retry when the upload fails', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    cloud.failNext.upload = 'network'
    fireEvent.click(within(await screen.findByTestId('migration-dialog')).getByRole('button', { name: t.import }))
    const offer = screen.getByTestId('migration-dialog')
    await waitFor(() => expect(offer).toHaveTextContent(t.failed))
    expect(offer).toHaveTextContent(en.auth.errors.network)
    expect(JSON.parse(localStorage.getItem(MIGRATION_KEY) ?? '{}')).toEqual({})
    fireEvent.click(screen.getByRole('button', { name: t.retry }))
    expect(await screen.findByText(t.doneTitle)).toBeInTheDocument()
    expect(cloud.dataOf('ana@example.test').sessions.size).toBe(2)
  })

  it('reports an already-complete account without uploading', async () => {
    await renderAt('/')
    await signIn('ana@example.test')
    // The account already has this data (imported from another browser with the same history).
    const store = useMigrationStore.getState()
    await act(async () => {
      await store.run(cloud.ports().data)
    })
    act(() => useMigrationStore.setState({ phase: 'offer', dialogOpen: true, report: null }))
    localStorage.removeItem(MIGRATION_KEY)
    fireEvent.click(within(screen.getByTestId('migration-dialog')).getByRole('button', { name: t.import }))
    expect(await screen.findByText(t.doneBody(0, 0, 0))).toBeInTheDocument()
    expect(cloud.uploads).toBe(1)
  })
})

describe('reviewed games', () => {
  it('lists and copies the guest’s reviewed games on import, keeping the guest copy', async () => {
    await reviewStorage.of(null).putReview(storedReview('g1', NOW).cacheKey, storedReview('g1', NOW).result)
    await reviewStorage.of(null).putGame(savedGame('g1', NOW))
    await renderAt('/')
    await signIn('ana@example.test')
    const offer = await screen.findByTestId('migration-dialog')
    await waitFor(() => expect(within(offer).getByTestId('migration-summary')).toHaveTextContent(t.games(1)))
    fireEvent.click(within(offer).getByRole('button', { name: t.import }))
    expect(await screen.findByText(t.gamesDone(1), { exact: false })).toBeInTheDocument()
    await act(async () => {
      await syncNow()
    })
    expect([...cloud.dataOf('ana@example.test').games.keys()]).toEqual(['lichess:g1'])
    expect(cloud.dataOf('ana@example.test').reviews.size).toBe(1)
    expect(await reviewStorage.of(null).listGames()).toHaveLength(1)
  })
})

describe('account page', () => {
  it('shows the decision and lets the user import later', async () => {
    await renderAt('/account')
    await signIn('ana@example.test')
    fireEvent.click(within(await screen.findByTestId('migration-dialog')).getByRole('button', { name: t.keepSeparate }))
    const section = await screen.findByTestId('local-data')
    expect(section).toHaveTextContent(t.sectionDeclined)
    fireEvent.click(within(section).getByRole('button', { name: t.importNow }))
    fireEvent.click(within(await screen.findByTestId('migration-dialog')).getByRole('button', { name: t.import }))
    await screen.findByText(t.doneTitle)
    fireEvent.click(screen.getByRole('button', { name: t.close }))
    await waitFor(() => expect(screen.getByTestId('local-data')).toHaveTextContent(t.sectionImported))
    expect(within(screen.getByTestId('local-data')).queryByRole('button', { name: t.importNow })).not.toBeInTheDocument()
  })

  it('speaks Arabic', async () => {
    useLocaleStore.setState({ locale: 'ar' })
    await renderAt('/')
    await signIn('ana@example.test')
    const offer = await screen.findByTestId('migration-dialog')
    expect(offer).toHaveTextContent(ar.auth.migration.title)
    expect(within(offer).getByRole('button', { name: ar.auth.migration.import })).toBeInTheDocument()
  })
})
