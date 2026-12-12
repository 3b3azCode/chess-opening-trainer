import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StreakCelebration, StreakFlame } from '@/components/layout/StreakFlame'
import { EMPTY_ACTIVITY, MAX_ACTIVITY_DAYS, addActivity, dayStreak, parseActivity } from '@/progress/activity-log'
import { EMPTY_PROGRESS } from '@/progress/progress.types'
import type { SessionSummary } from '@/progress/progress.types'
import { setStorageScope } from '@/storage/storage-scope'
import { ACTIVITY_KEY, clearActivity, recordOnce, useActivityStore } from '@/stores/activity.store'
import { useProgressStore } from '@/stores/progress.store'
import { resetProgress } from '@/stores/sync.store'

const NOW = new Date(2026, 11, 12, 15, 0).getTime()
const at = (days: number, hour = 15): number => new Date(2026, 11, 12 + days, hour, 0).getTime()
const session = (endedAt: number) => ({ id: String(endedAt), endedAt }) as unknown as SessionSummary

describe('activity log', () => {
  it('counts each kind per local day without changing the old log', () => {
    const one = addActivity(EMPTY_ACTIVITY, 'play', at(0, 0))
    const two = addActivity(addActivity(one, 'play', at(0, 23)), 'opening', at(0))
    expect(two.days).toEqual({ '2026-12-12': { play: 2, opening: 1 } })
    expect(EMPTY_ACTIVITY.days).toEqual({})
  })

  it('keeps a bounded number of days, newest first', () => {
    let log = EMPTY_ACTIVITY
    for (let day = 0; day < MAX_ACTIVITY_DAYS + 3; day += 1) log = addActivity(log, 'train', at(day))
    expect(Object.keys(log.days)).toHaveLength(MAX_ACTIVITY_DAYS)
    expect(log.days['2026-12-12']).toBeUndefined()
  })

  it('drops damaged data instead of throwing', () => {
    expect(parseActivity('{oops')).toBe(EMPTY_ACTIVITY)
    expect(parseActivity('{"version":2,"days":{}}')).toBe(EMPTY_ACTIVITY)
    expect(parseActivity('{"version":1,"days":{"x":{"play":1},"2026-12-11":{"play":-1},"2026-12-12":{"play":2,"hack":9}}}').days).toEqual({ '2026-12-12': { play: 2 } })
  })

  it('joins logged days and finished sessions into one streak', () => {
    const log = addActivity(addActivity(EMPTY_ACTIVITY, 'opening', at(0)), 'play', at(-2))
    expect(dayStreak(log, [session(at(-1))], NOW)).toEqual({ current: 3, longest: 3, activeToday: true })
    expect(dayStreak(EMPTY_ACTIVITY, [session(at(-1))], NOW)).toEqual({ current: 1, longest: 1, activeToday: false })
    expect(dayStreak(EMPTY_ACTIVITY, [session(at(-2))], NOW).current).toBe(0)
  })
})

describe('streak flame', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
    localStorage.clear()
    useActivityStore.setState({ log: EMPTY_ACTIVITY, lit: 0 })
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
  })
  afterEach(() => {
    setStorageScope(null)
    vi.useRealTimers()
  })

  const show = () =>
    render(
      <MemoryRouter>
        <StreakCelebration />
        <StreakFlame variant="floating" />
      </MemoryRouter>,
    )
  const record = (...args: Parameters<ReturnType<typeof useActivityStore.getState>['record']>) => act(() => useActivityStore.getState().record(...args))

  it('is absent until the first action today, then shows the streak and celebrates once', () => {
    record('play', at(-1))
    useActivityStore.setState({ lit: 0 })
    show()
    expect(screen.queryByTestId('streak-floating')).toBeNull()

    record('opening')
    expect(screen.getByTestId('streak-floating')).toHaveAccessibleName('Day streak: 2 days')
    expect(screen.getByTestId('streak-celebration')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(3000))
    expect(screen.queryByTestId('streak-celebration')).toBeNull()

    record('analysis')
    expect(screen.queryByTestId('streak-celebration')).toBeNull()
    expect(screen.getByTestId('streak-floating')).toHaveTextContent('2')
  })

  it('goes out after midnight until the next action', () => {
    show()
    record('play')
    expect(screen.getByTestId('streak-floating')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(10 * 3_600_000))
    expect(screen.queryByTestId('streak-floating')).toBeNull()
    record('play')
    expect(screen.getByTestId('streak-floating')).toHaveTextContent('2')
  })

  it('counts one game once, and keeps accounts on one browser apart', () => {
    const game = {}
    recordOnce(game, 'play')
    recordOnce(game, 'play')
    expect(useActivityStore.getState().log.days['2026-12-12']).toEqual({ play: 1 })
    setStorageScope('alice')
    expect(useActivityStore.getState().log).toEqual(EMPTY_ACTIVITY)
    useActivityStore.getState().record('analysis')
    expect(localStorage.getItem(`${ACTIVITY_KEY}@alice`)).toContain('analysis')
    setStorageScope(null)
    expect(useActivityStore.getState().log.days['2026-12-12']).toEqual({ play: 1 })
  })

  it('is deleted with the training progress', async () => {
    useActivityStore.getState().record('train')
    await resetProgress()
    expect(localStorage.getItem(ACTIVITY_KEY)).toBeNull()
    expect(useActivityStore.getState().log).toEqual(EMPTY_ACTIVITY)
    clearActivity()
  })
})
