import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StartupSplash } from '@/components/layout/StartupSplash'
import { SPLASH_KEY, SPLASH_TIMING, afterSplash, markSplashSeen, shouldShowSplash } from '@/utils/splash'

describe('splash flag', () => {
  it('shows only while the flag is missing, and never when storage is unavailable or throws', () => {
    const map = new Map<string, string>()
    const storage = { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value) }
    expect(shouldShowSplash(storage)).toBe(true)
    markSplashSeen(storage)
    expect(map.get(SPLASH_KEY)).toBe('1')
    expect(shouldShowSplash(storage)).toBe(false)
    expect(shouldShowSplash(null)).toBe(false)
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(shouldShowSplash(broken)).toBe(false)
    expect(() => markSplashSeen(broken)).not.toThrow()
  })
})

describe('StartupSplash', () => {
  beforeEach(() => {
    localStorage.removeItem(SPLASH_KEY)
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    localStorage.removeItem(SPLASH_KEY)
  })

  it('holds back heavy work until it has left the screen', () => {
    const heavy = vi.fn()
    const cancelled = vi.fn()
    render(<StartupSplash />)
    afterSplash(heavy)
    afterSplash(cancelled)()
    act(() => vi.advanceTimersByTime(SPLASH_TIMING.exitAt))
    expect(heavy).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(SPLASH_TIMING.doneAt - SPLASH_TIMING.exitAt))
    expect(heavy).toHaveBeenCalledTimes(1)
    expect(cancelled).not.toHaveBeenCalled()
    // Later visits have no splash: nothing waits.
    const later = vi.fn()
    afterSplash(later)
    expect(later).toHaveBeenCalledTimes(1)
  })

  it('plays once on the first visit, then removes itself and never shows again', () => {
    const first = render(<StartupSplash />)
    const splash = screen.getByTestId('startup-splash')
    expect(splash).toHaveAttribute('aria-hidden', 'true')
    expect(localStorage.getItem(SPLASH_KEY)).toBe('1')
    // The rook (solid shape) and its eyes are part of the character.
    expect(splash.querySelector('.splash-rook-shape')).not.toBeNull()
    expect(splash.querySelectorAll('.splash-eyes path')).toHaveLength(2)
    expect(splash.querySelectorAll('.splash-cell')).toHaveLength(9)
    // Eight squares react to the shockwave; the centre (epicentre) stays put.
    expect(splash.querySelectorAll('.splash-cell.is-quaking')).toHaveLength(8)
    expect(splash.querySelector('.splash-eyes')).not.toBeNull()

    act(() => vi.advanceTimersByTime(SPLASH_TIMING.exitAt))
    expect(screen.getByTestId('startup-splash')).toHaveClass('is-exiting')
    act(() => vi.advanceTimersByTime(SPLASH_TIMING.doneAt - SPLASH_TIMING.exitAt))
    expect(screen.queryByTestId('startup-splash')).not.toBeInTheDocument()
    first.unmount()

    // A later load (or a remount) does not show it.
    render(<StartupSplash />)
    expect(screen.queryByTestId('startup-splash')).not.toBeInTheDocument()
  })

  it('can be skipped with a key or a click', () => {
    const view = render(<StartupSplash />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByTestId('startup-splash')).toHaveClass('is-exiting')
    act(() => vi.advanceTimersByTime(SPLASH_TIMING.doneAt - SPLASH_TIMING.exitAt))
    expect(screen.queryByTestId('startup-splash')).not.toBeInTheDocument()
    view.unmount()

    localStorage.removeItem(SPLASH_KEY)
    render(<StartupSplash />)
    fireEvent.click(screen.getByTestId('startup-splash'))
    expect(screen.getByTestId('startup-splash')).toHaveClass('is-exiting')
  })
})
