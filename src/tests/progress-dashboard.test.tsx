/** My Progress dashboard (Phase 7.3): the pure model, recommendations and the page. */
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import { niceMax } from '@/components/progress/chart.utils'
import { ACTIVITY_DAYS, computeDashboard, openingMastery, recommend } from '@/features/progress/dashboard'
import { useLocaleStore } from '@/i18n'
import { en } from '@/i18n/messages.en'
import { DAY_MS, EMPTY_PROGRESS, applySessions, recordLessonLine } from '@/progress'
import { saveProgress } from '@/storage/progress-storage'
import { useProgressStore } from '@/stores/progress.store'
import { NOW, PIANISSIMO, line, position, result } from './helpers/progress'
import { repertoire } from './helpers/training'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

/** Day 1: e4 first try, Nf3 revealed, Bc4 after a retry. Day 2: e4 and c3 first try. */
const progress = () =>
  applySessions(EMPTY_PROGRESS, [
    result('s1', NOW - DAY_MS, [position(0, 'first-try'), position(1, 'revealed'), position(2, 'after-retry', 1)], { completedLineIds: [line.id] }),
    result('s2', NOW - 60_000, [position(0, 'first-try'), position(3, 'first-try')]),
  ])

describe('dashboard model', () => {
  it('computes totals, activity, trend and mastery from saved progress only', () => {
    const dashboard = computeDashboard(progress(), [repertoire], NOW)
    expect(dashboard.hasActivity).toBe(true)
    expect(dashboard.totals).toMatchObject({ sessions: 2, positions: 5, firstTry: 3, currentStreak: 2 })
    expect(dashboard.activeToday).toBe(true)
    expect(dashboard.daily).toHaveLength(ACTIVITY_DAYS)
    expect(dashboard.daily.at(-1)).toMatchObject({ sessions: 1, positions: 2 })
    expect(dashboard.trend.map((point) => point.recall)).toEqual([1 / 3, 1])
    const [opening] = dashboard.openings
    expect(opening!.summary.seen).toBe(4)
    expect(opening!.linesCompleted).toBe(1)
    // Shared moves (1.e4 2.Nf3 3.Bc4) count for the opening, not for a variation. The position
    // after 3...Bc5 belongs to the Giuoco Piano, and to the Pianissimo too (it may start with 4.d3).
    const variation = (id: string) => opening!.variations.find((item) => item.id === id)!
    expect(variation('italian.giuoco-piano').summary.seen).toBe(1)
    expect(variation(PIANISSIMO).summary.seen).toBe(1)
    expect(variation(PIANISSIMO).depth).toBeGreaterThan(0)
    expect(variation('italian.two-knights').summary.seen).toBe(0)
  })

  it('reports an empty dashboard without activity, and counts Learn lessons as activity', () => {
    expect(computeDashboard(EMPTY_PROGRESS, [repertoire], NOW).hasActivity).toBe(false)
    expect(computeDashboard(recordLessonLine(EMPTY_PROGRESS, 'italian-game', line.id, NOW), [repertoire], NOW).hasActivity).toBe(true)
  })

  it('counts due, weak and mistake positions with the same rules as the queues', () => {
    const later = openingMastery(repertoire, progress(), NOW + 2 * DAY_MS)
    expect(later.dueNow).toBe(4)
    expect(later.mistakes).toBe(2)
  })
})

describe('recommendations', () => {
  it('suggests a first lesson when nothing was practised', () => {
    const empty = computeDashboard(EMPTY_PROGRESS, [repertoire], NOW)
    expect(empty.recommendations.map((rec) => rec.kind)).toEqual(['first-lesson'])
  })

  it('prioritizes due reviews, then mistakes, then a streak, a weak and a new variation', () => {
    const state = progress()
    // The next day at 13:00: everything is due, nothing was practised today yet.
    const later = NOW + DAY_MS + 3_600_000
    const dashboard = computeDashboard(state, [repertoire], later)
    const all = recommend(dashboard.openings, dashboard.totals, dashboard.activeToday, 10)
    expect(all.map((rec) => rec.kind)).toEqual(['smart', 'mistakes', 'keep-streak', 'weak-variation', 'new-variation'])
    expect(all[0]!.count).toBe(4)
    expect(all[2]!.count).toBe(2)
    const fresh = all.find((rec) => rec.kind === 'new-variation')!
    const variation = dashboard.openings[0]!.variations.find((item) => item.id === fresh.variationId)!
    expect(variation).toMatchObject({ depth: 0, summary: expect.objectContaining({ seen: 0 }) })
    expect(dashboard.recommendations).toHaveLength(3)
  })

  it('picks clean axis maxima', () => {
    expect([0, 3, 5, 9, 12, 26, 140].map(niceMax)).toEqual([4, 4, 5, 10, 20, 50, 200])
  })
})

describe('progress page', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    useLocaleStore.setState({ locale: 'en' })
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  const renderPage = () =>
    render(
      <MemoryRouter initialEntries={['/progress']}>
        <App />
      </MemoryRouter>,
    )

  it('shows an explained empty state with working links', () => {
    saveProgress(EMPTY_PROGRESS)
    useProgressStore.getState().reload()
    renderPage()
    const empty = screen.getByTestId('progress-empty')
    expect(empty).toHaveTextContent(en.progress.emptyTitle)
    expect(within(empty).getByRole('link', { name: en.progress.emptyLearn })).toHaveAttribute('href', '/learn?opening=italian-game&scope=all')
  })

  it('renders tiles, recommendations, charts with table views and mastery per variation', () => {
    saveProgress(progress())
    useProgressStore.getState().reload()
    renderPage()
    expect(screen.getByTestId('tile-streak')).toHaveTextContent('2')
    expect(screen.getByTestId('tile-recall')).toHaveTextContent('60%')
    expect(screen.getByTestId('tile-recall')).toHaveTextContent('3 of 5 positions')
    expect(screen.getByTestId('recommendations')).toBeInTheDocument()
    const chart = screen.getByTestId('activity-chart')
    expect(within(chart).getAllByRole('button')).toHaveLength(ACTIVITY_DAYS)
    const recall = screen.getByTestId('recall-chart')
    expect(within(recall).getAllByRole('button')).toHaveLength(2)
    // The same numbers as a table.
    fireEvent.click(screen.getAllByRole('button', { name: en.progress.showTable })[1]!)
    expect(screen.getByRole('columnheader', { name: en.progress.colRecall })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '33%' })).toBeInTheDocument()
    // Mastery: opening value plus one row per variation with a working practice link.
    const mastery = screen.getByTestId('mastery-italian-game')
    expect(within(mastery).getByTestId('opening-mastery-value')).toHaveTextContent('%')
    const rows = within(within(mastery).getByTestId('variation-mastery')).getAllByRole('listitem')
    expect(rows).toHaveLength(repertoire.getVariations().length)
    expect(within(mastery).getByRole('link', { name: 'Practice Giuoco Pianissimo' })).toHaveAttribute(
      'href',
      `/practice?opening=italian-game&scope=variation%3A${PIANISSIMO}&mode=guided&run=1`,
    )
  })

  it('renders in Arabic with RTL-safe charts', () => {
    saveProgress(progress())
    useProgressStore.getState().reload()
    useLocaleStore.setState({ locale: 'ar' })
    renderPage()
    expect(screen.getByRole('heading', { name: 'تقدّمي' })).toBeInTheDocument()
    expect(screen.getByTestId('activity-chart')).toHaveAttribute('dir', 'ltr')
  })
})
