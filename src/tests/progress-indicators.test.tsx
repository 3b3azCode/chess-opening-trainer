/** Progress indicators in the Opening Library, Opening Details and the Learn / Practice setup (Phase 7.4). */
import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import { variationCardId } from '@/components/openings/opening-view.utils'
import { useLocaleStore } from '@/i18n'
import { ar } from '@/i18n/messages.ar'
import { en } from '@/i18n/messages.en'
import { DAY_MS, EMPTY_PROGRESS, applySessions, recordLessonLine, scopeMastery } from '@/progress'
import { saveProgress } from '@/storage/progress-storage'
import { useProgressStore } from '@/stores/progress.store'
import { NOW, line, position, result } from './helpers/progress'
import { repertoire } from './helpers/training'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

/** e4 first try and c3 (Giuoco Piano) revealed, one day ago: both are due again now (1-day interval, 10-minute relearn). */
const seeded = () =>
  recordLessonLine(
    applySessions(EMPTY_PROGRESS, [result('s1', NOW - DAY_MS, [position(0, 'first-try'), position(3, 'revealed')])]),
    'italian-game',
    line.id,
    NOW - DAY_MS,
  )

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

const seed = (): void => {
  saveProgress(seeded())
  useProgressStore.getState().reload()
}

describe('progress indicators', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    useLocaleStore.setState({ locale: 'en' })
    localStorage.clear()
    useProgressStore.getState().reload()
  })
  afterEach(() => {
    vi.useRealTimers()
    useLocaleStore.setState({ locale: 'en' })
    localStorage.clear()
    useProgressStore.getState().reload()
  })

  it('keeps the library card free of progress until something was practised', () => {
    renderAt('/openings')
    expect(screen.queryByTestId('scope-progress')).not.toBeInTheDocument()
  })

  it('shows the opening mastery and due count on the library card', () => {
    seed()
    renderAt('/openings')
    const card = screen.getAllByTestId('opening-card').find((item) => within(item).queryByRole('heading', { name: 'Italian Game' }) !== null)!
    const indicator = within(card).getByTestId('scope-progress')
    const expected = Math.round(scopeMastery(repertoire, { kind: 'all' }, seeded().cards, NOW).mastery * 100)
    expect(within(indicator).getByTestId('scope-progress-value')).toHaveTextContent(`${expected}%`)
    expect(within(indicator).getByTestId('scope-progress-due')).toHaveTextContent(en.progress.due(2))
    expect(within(indicator).getByRole('img')).toHaveAccessibleName(expect.stringContaining('Italian Game'))
  })

  it('says "not practised yet" in the opening hero when there is no progress', () => {
    renderAt('/openings/italian-game')
    expect(screen.getByTestId('scope-progress')).toHaveTextContent(en.progress.indicator.none)
  })

  it('marks only the practised variation cards on the opening page', () => {
    seed()
    renderAt('/openings/italian-game')
    const card = (id: string) => document.getElementById(variationCardId(id))!
    // The answer c3 leads into the Giuoco Piano; nothing was practised in the Two Knights.
    expect(within(card('italian.giuoco-piano')).getByTestId('scope-progress-due')).toHaveTextContent(en.progress.due(1))
    expect(within(card('italian.two-knights')).queryByTestId('scope-progress')).not.toBeInTheDocument()
    // Hero: the whole opening, with its practised count.
    const hero = screen.getAllByTestId('scope-progress')[0]!
    expect(hero).toHaveTextContent(en.progress.practised(2, scopeMastery(repertoire, { kind: 'all' }, seeded().cards, NOW).total))
  })

  it('shows the selected scope in the Practice setup and studied lines in the Learn setup', () => {
    seed()
    const practice = renderAt('/practice?opening=italian-game&scope=all&engine=0')
    expect(screen.getByTestId('scope-progress')).toHaveTextContent(/^2 of \d+ positions practised$/)
    practice.unmount()

    renderAt('/learn?opening=italian-game&scope=all&engine=0')
    const indicator = screen.getByTestId('scope-progress')
    expect(indicator).toHaveTextContent(/1 of \d+ lines learned/)
    expect(within(indicator).queryByTestId('scope-progress-due')).not.toBeInTheDocument()
  })

  it('updates when a new session is recorded and speaks Arabic', () => {
    useLocaleStore.setState({ locale: 'ar' })
    renderAt('/openings/italian-game')
    expect(screen.getByTestId('scope-progress')).toHaveTextContent(ar.progress.indicator.none)
    act(() => useProgressStore.getState().recordSession(result('s2', NOW - 60_000, [position(0, 'first-try')])))
    expect(screen.getAllByTestId('scope-progress')[0]).toHaveTextContent(ar.progress.indicator.label)
  })
})
