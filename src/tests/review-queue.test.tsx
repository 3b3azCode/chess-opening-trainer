/** Smart Practice and Mistake Review (Phase 7.2): queue planning and the Practice page flow. */
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import { modeLabel, planQueue, queueConfig, QUEUE_SESSION_SIZE } from '@/features/training/reviewQueue'
import { useLocaleStore } from '@/i18n'
import { en } from '@/i18n/messages.en'
import { relativeTime } from '@/i18n/relative-time'
import { DAY_MS, EMPTY_PROGRESS, applySessions } from '@/progress'
import { clearSessionResults } from '@/storage/session-results'
import { saveProgress } from '@/storage/progress-storage'
import { useProgressStore } from '@/stores/progress.store'
import { defaultConfig } from '@/training/training.config'
import { NOW, PIANISSIMO, position, result, whitePlies } from './helpers/progress'
import { repertoire } from './helpers/training'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

/** e4 first try, Nf3 revealed, Bc4 after two wrong attempts. */
const progress = () => applySessions(EMPTY_PROGRESS, [result('s1', NOW, [position(0, 'first-try'), position(1, 'revealed'), position(2, 'after-retry', 2)])])

describe('queue planning', () => {
  it('plans smart practice by priority and counts the reasons', () => {
    const plan = planQueue('smart', repertoire, { kind: 'all' }, progress().cards, NOW + 1.5 * DAY_MS)
    expect(plan.available).toBe(3)
    expect(plan.reasons).toEqual({ relearn: 1, overdue: 2, weak: 0, mistake: 0 })
    expect(plan.items[0]!.expectedSan).toEqual([whitePlies[1]!.san])
    expect(plan.nextDueAt).toBeNull()
  })

  it('offers only weak positions before anything is due and reports the next due time', () => {
    const cards = applySessions(EMPTY_PROGRESS, [result('s1', NOW, [position(0, 'first-try'), position(2, 'after-retry', 1)])]).cards
    const plan = planQueue('smart', repertoire, { kind: 'all' }, cards, NOW + 1000)
    expect(plan.reasons.weak).toBe(1)
    expect(plan.nextDueAt).toBe(NOW + DAY_MS)
  })

  it('plans mistake review and narrows queues to the selected scope', () => {
    const cards = progress().cards
    expect(planQueue('mistakes', repertoire, { kind: 'all' }, cards, NOW).available).toBe(2)
    // A deep Pianissimo position belongs to the Pianissimo scope, not to the Hungarian Defense
    // (which shares only the first three White moves).
    const deep = applySessions(EMPTY_PROGRESS, [result('s2', NOW, [position(4, 'revealed')])]).cards
    expect(planQueue('mistakes', repertoire, { kind: 'variation', variationId: 'italian.hungarian' }, deep, NOW).available).toBe(0)
    expect(planQueue('mistakes', repertoire, { kind: 'variation', variationId: PIANISSIMO }, deep, NOW).available).toBe(1)
  })

  it('caps a session and builds a review configuration tagged with its source', () => {
    const plan = planQueue('smart', repertoire, { kind: 'all' }, progress().cards, NOW + 1.5 * DAY_MS, 2)
    expect(plan.items).toHaveLength(2)
    expect(plan.available).toBe(3)
    expect(QUEUE_SESSION_SIZE).toBe(10)
    const config = queueConfig(defaultConfig('italian-game', 'guided'), 'smart', plan.items)
    expect(config).toMatchObject({ mode: 'review', reviewSource: 'smart', hintsEnabled: true })
    expect(config.reviewItems).toHaveLength(2)
    expect(modeLabel(en, 'review', 'smart')).toBe('Smart practice')
    expect(modeLabel(en, 'review', 'mistakes')).toBe('Mistake review')
    expect(modeLabel(en, 'guided')).toBe('Guided practice')
  })

  it('formats relative due times', () => {
    expect(relativeTime('en', NOW + 3 * 3_600_000, NOW)).toBe('in 3 hours')
    expect(relativeTime('en', NOW + DAY_MS, NOW)).toBe('tomorrow')
  })
})

describe('practice page queues', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
    vi.setSystemTime(NOW + 1.5 * DAY_MS)
    useLocaleStore.setState({ locale: 'en' })
    clearSessionResults()
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  function LocationProbe() {
    const location = useLocation()
    return <span data-testid="location">{location.pathname + location.search}</span>
  }

  const renderRoute = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>,
    )

  const withProgress = (): void => {
    saveProgress(progress())
    useProgressStore.getState().reload()
  }

  it('explains that queues need practice first', () => {
    saveProgress(EMPTY_PROGRESS)
    useProgressStore.getState().reload()
    renderRoute('/practice?opening=italian-game&engine=0')
    const panel = screen.getByTestId('review-queue')
    expect(panel).toHaveTextContent(en.training.queue.noProgress)
    expect(within(panel).queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows queue counts and starts a Smart Practice session from saved progress', () => {
    withProgress()
    renderRoute('/practice?opening=italian-game&engine=0')
    const smart = screen.getByTestId('queue-smart')
    expect(smart).toHaveTextContent('3 positions waiting')
    expect(smart).toHaveTextContent('1 forgotten · 2 due')
    expect(screen.getByTestId('queue-mistakes')).toHaveTextContent('2 positions waiting')
    fireEvent.click(within(smart).getByRole('button', { name: 'Start Smart practice' }))
    expect(screen.getByTestId('location')).toHaveTextContent('mode=smart')
    expect(screen.getByTestId('location')).toHaveTextContent('run=1')
    expect(screen.getByRole('heading', { name: 'Smart practice' })).toBeInTheDocument()
    expect(screen.getByTestId('training-status')).toHaveTextContent('Your move (White)')
  })

  it('opens Mistake Review from a link', () => {
    withProgress()
    renderRoute('/practice?opening=italian-game&scope=all&mode=mistakes&engine=0&run=1')
    expect(screen.getByRole('heading', { name: 'Mistake review' })).toBeInTheDocument()
  })

  it('shows an explained empty state for a queue with nothing waiting and returns to the setup', () => {
    saveProgress(applySessions(EMPTY_PROGRESS, [result('s1', NOW + 1.5 * DAY_MS - 1000, [position(0, 'first-try')])]))
    useProgressStore.getState().reload()
    renderRoute('/practice?opening=italian-game&scope=all&mode=smart&engine=0&run=1')
    const empty = screen.getByTestId('queue-empty')
    expect(empty).toHaveTextContent(en.training.queue.emptyTitle)
    expect(empty).toHaveTextContent('Next review tomorrow.')
    fireEvent.click(within(empty).getByRole('button', { name: en.training.queue.backToSetup }))
    expect(screen.getByTestId('location')).not.toHaveTextContent('run=1')
    expect(screen.getByTestId('location')).not.toHaveTextContent('mode=smart')
    expect(screen.getByTestId('review-queue')).toBeInTheDocument()
  })
})
