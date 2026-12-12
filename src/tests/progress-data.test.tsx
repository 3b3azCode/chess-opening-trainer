/** Progress export, import and reset (Phase 8.3): files, the Settings section and the account reset. */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@/app/App'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { setCloudPortsForTests } from '@/cloud/cloud.runtime'
import { en } from '@/i18n/messages.en'
import { DAY_MS, EMPTY_PROGRESS, applySession, applySessions } from '@/progress'
import { recordLessonLine } from '@/progress/progress.ingest'
import { mergeProgressFile, parseProgressFile, progressFileName, progressFileText } from '@/storage/progress-file'
import { loadProgress, saveProgress } from '@/storage/progress-storage'
import { loadSessionResults, saveSessionResult } from '@/storage/session-results'
import { resetAuthForTests, useAuthStore } from '@/stores/auth.store'
import { resetMigrationForTests } from '@/stores/migration.store'
import { useProgressStore } from '@/stores/progress.store'
import { resetProgress, resetSyncForTests, syncNow } from '@/stores/sync.store'
import { FakeCloud } from './helpers/cloud'
import { NOW, line, position, result } from './helpers/progress'

beforeAll(preloadAppRoutes)

const t = en.settings.data
const trained = recordLessonLine(
  applySessions(EMPTY_PROGRESS, [
    result('a', NOW - 3 * DAY_MS, [position(0, 'first-try'), position(1, 'after-retry', 1)], { completedLineIds: [line.id] }),
    result('b', NOW - DAY_MS, [position(0, 'hinted')]),
  ]),
  'italian-game', line.id, NOW - DAY_MS,
)
const parsedOk = (text: string) => {
  const parsed = parseProgressFile(text)
  if (!parsed.ok) throw new Error(parsed.error)
  return parsed
}
const edited = (change: (file: { version: number; progress: Record<string, unknown> }) => void): string => {
  const file = JSON.parse(progressFileText(trained, NOW)) as { version: number; progress: Record<string, unknown> }
  change(file)
  return JSON.stringify(file)
}

beforeEach(() => {
  localStorage.clear()
  useProgressStore.getState().reload()
})
afterEach(() => {
  resetSyncForTests()
  setCloudPortsForTests(null)
  resetAuthForTests()
  resetMigrationForTests()
  localStorage.clear()
  useProgressStore.getState().reload()
})

describe('progress file', () => {
  it('restores everything on an empty device', () => {
    const { progress, skipped } = parsedOk(progressFileText(trained, NOW))
    expect(skipped).toBe(0)
    const merged = mergeProgressFile(EMPTY_PROGRESS, progress)
    expect(merged.progress).toEqual({ ...trained, ingested: [] })
    expect(merged).toMatchObject({ sessionsAdded: 2, positionsUpdated: 2 })
  })

  it('importing the same file again changes nothing', () => {
    const merged = mergeProgressFile(trained, parsedOk(progressFileText(trained, NOW)).progress)
    expect(merged).toEqual({ progress: trained, sessionsAdded: 0, positionsUpdated: 0 })
    expect(merged.progress).toBe(trained)
  })

  it('an old backup never lowers newer progress', () => {
    const newer = applySession(trained, result('c', NOW, [position(0, 'first-try')]))
    const merged = mergeProgressFile(newer, parsedOk(progressFileText(trained, NOW)).progress)
    expect(merged.progress).toBe(newer)
  })

  it('holds training only, and names the file by date', () => {
    expect(Object.keys(JSON.parse(progressFileText(trained, NOW)) as object).sort()).toEqual(['app', 'exportedAt', 'kind', 'progress', 'version'])
    expect(progressFileName(NOW)).toBe('chess-opening-progress-2026-12-10.json')
  })

  it('refuses files that are not a progress backup', () => {
    for (const text of ['', '{', 'null', '[]', '{"a":1}', '{"app":"chess-opening-trainer","kind":"progress","version":1}']) {
      expect(parseProgressFile(text)).toEqual({ ok: false, error: 'not-progress' })
    }
    expect(parseProgressFile(edited((file) => { file.version = 2 }))).toEqual({ ok: false, error: 'newer-version' })
    expect(parseProgressFile(edited((file) => { file.progress = {} }))).toEqual({ ok: false, error: 'empty' })
  })

  it('skips damaged records and keeps the good ones', () => {
    const text = edited((file) => {
      const cards = Object.values(file.progress.cards as Record<string, { srs: { dueAt: unknown } }>)
      cards[0]!.srs.dueAt = 1e300
      ;(file.progress.sessions as unknown[]).push({ id: 'x' }, null)
      file.progress.lines = { ...(file.progress.lines as object), bad: { completions: -1, lastCompletedAt: 'now' } }
    })
    const { progress, skipped } = parsedOk(text)
    expect(skipped).toBe(4)
    expect(Object.keys(progress.cards)).toHaveLength(1)
    expect(progress.sessions.map((session) => session.id)).toEqual(['a', 'b'])
    expect(progress.lines).toEqual(trained.lines)
  })
})

const openSettings = () =>
  render(
    <MemoryRouter initialEntries={['/settings']}>
      <App />
    </MemoryRouter>,
  )
const pick = (text: string) =>
  fireEvent.change(screen.getByLabelText(t.import, { selector: 'input' }), { target: { files: [new File([text], 'progress.json', { type: 'application/json' })] } })

const openAsGuest = async () => {
  openSettings()
  await act(() => useAuthStore.getState().start())
}

describe('Training progress in Settings (guest)', () => {
  it('imports a file and reports what was added', async () => {
    await openAsGuest()
    expect(screen.getByRole('button', { name: t.export })).toBeDisabled()
    expect(screen.getByRole('button', { name: t.reset })).toBeDisabled()
    pick(progressFileText(trained, NOW))
    expect(await screen.findByText(t.imported(2, 2))).toBeInTheDocument()
    expect(screen.getByTestId('progress-size')).toHaveTextContent('2 sessions and 2 reviewed positions.')
    expect(loadProgress().sessions).toHaveLength(2)
    pick('{')
    expect(await screen.findByText(t.errors['not-progress'])).toBeInTheDocument()
    expect(loadProgress().sessions).toHaveLength(2)
  })

  it('exports the stored progress as a file', async () => {
    let blob: Blob | null = null
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (value: Blob) => { blob = value; return 'blob:x' }, revokeObjectURL: () => undefined }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    saveProgress(trained)
    act(() => useProgressStore.getState().reload())
    await openAsGuest()
    fireEvent.click(screen.getByRole('button', { name: t.export }))
    expect(click).toHaveBeenCalledTimes(1)
    expect(parsedOk(await blob!.text()).progress.sessions).toEqual(trained.sessions)
    click.mockRestore()
    vi.unstubAllGlobals()
  })

  it('deletes only after a confirmation, the session history included', async () => {
    saveSessionResult(result('b', NOW, [position(0, 'hinted')]))
    saveProgress(trained)
    act(() => useProgressStore.getState().reload())
    await openAsGuest()
    fireEvent.click(screen.getByRole('button', { name: t.reset }))
    expect(screen.getByText(t.confirmDevice)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.cancel })).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: t.cancel }))
    expect(useProgressStore.getState().progress.sessions).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: t.reset }))
    fireEvent.click(screen.getByRole('button', { name: t.confirm }))
    expect(await screen.findByText(t.resetDone)).toBeInTheDocument()
    expect(loadProgress()).toEqual(EMPTY_PROGRESS)
    expect(loadSessionResults()).toEqual([])
    // Delete is disabled now, so the keyboard focus moves to the next useful button.
    await waitFor(() => expect(screen.getByRole('button', { name: t.import })).toHaveFocus())
  })
})

describe('reset of an account', () => {
  let cloud: FakeCloud
  const EMAIL = 'ana@example.test'
  const userId = () => useAuthStore.getState().user!.id
  const settle = () => act(async () => { await syncNow() })
  const train = (id: string, at: number) => act(() => useProgressStore.getState().recordSession(result(id, at, [position(0, 'first-try')])))

  beforeEach(async () => {
    cloud = new FakeCloud()
    cloud.addAccount(EMAIL, 'password-1')
    setCloudPortsForTests(cloud.ports())
    resetAuthForTests()
    resetMigrationForTests()
    resetSyncForTests()
    openSettings()
    await act(async () => {
      await useAuthStore.getState().start()
      await useAuthStore.getState().signIn(EMAIL, 'password-1')
    })
    await settle()
    train('old', Date.now() - DAY_MS)
    await settle()
    expect(cloud.dataOf(EMAIL).sessions.size).toBe(1)
  })

  it('deletes on the server and here, and sync does not bring it back', async () => {
    cloud.dataOf(EMAIL).settings = { theme: 'dark' }
    await act(async () => expect((await resetProgress()).ok).toBe(true))
    await settle()
    const account = cloud.dataOf(EMAIL)
    expect([account.sessions.size, account.cards.size]).toEqual([0, 0])
    expect(account.settings.theme).toBe('dark')
    expect(loadProgress(userId()).sessions).toEqual([])
  })

  it('deletes nothing when the server cannot be reached', async () => {
    cloud.failNext.reset = 'network'
    await act(async () => expect(await resetProgress()).toEqual({ ok: false, error: 'network' }))
    expect(loadProgress(userId()).sessions).toHaveLength(1)
    expect(cloud.dataOf(EMAIL).sessions.size).toBe(1)
  })

  it('follows a reset made on another device: drops old training, keeps newer, applies it once', async () => {
    // The other device reset the account an hour ago; this one trained again since.
    const at = Date.now() - 3_600_000
    await cloud.ports().data.resetProgress(userId(), at)
    train('after', Date.now())
    await settle()
    expect(useProgressStore.getState().progress.sessions.map((session) => session.id)).toEqual(['after'])
    expect([...cloud.dataOf(EMAIL).sessions.keys()]).toEqual(['after'])

    // A backup restored after the reset is older than it, and still stays.
    act(() => {
      const store = useProgressStore.getState()
      store.importProgress(mergeProgressFile(store.progress, trained).progress)
    })
    await settle()
    await settle()
    expect([...cloud.dataOf(EMAIL).sessions.keys()].sort()).toEqual(['a', 'after', 'b'])
    expect(useProgressStore.getState().progress.sessions).toHaveLength(3)
  })

  it('asks in terms of the account and all devices', async () => {
    fireEvent.click(screen.getByRole('button', { name: t.reset }))
    await waitFor(() => expect(screen.getByText(t.confirmAccount)).toBeInTheDocument())
  })
})
