import { useEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

interface PlayerOptions {
  /** Frames in the loop. */
  readonly count: number
  /** Time each frame stays on screen. */
  readonly stepMs: number
  /** Extra time on the last frame before the loop restarts. */
  readonly holdMs?: number
  /** Frame shown (without animation) to users who prefer reduced motion. */
  readonly staticIndex: number
}

/**
 * Steps through demo frames only while the element is on screen and the tab is visible, so an
 * idle landing page costs nothing. Reduced-motion users get one meaningful still frame.
 */
export function useDemoPlayer<T extends Element>({ count, stepMs, holdMs = 0, staticIndex }: PlayerOptions) {
  const ref = useRef<T>(null)
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY)
  const [index, setIndex] = useState(0)
  const indexRef = useRef(0)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (element === null) return
    if (typeof IntersectionObserver !== 'function') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false), { threshold: 0.2 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (reduced || !visible || count < 2) return
    let timer = 0
    let current = indexRef.current
    // Each frame stays stepMs; the last one also holds before the loop restarts.
    const delayAfter = (frame: number): number => (frame === count - 1 ? stepMs + holdMs : stepMs)
    const schedule = (): void => {
      current = current >= count - 1 ? 0 : current + 1
      indexRef.current = current
      setIndex(current)
      timer = window.setTimeout(schedule, delayAfter(current))
    }
    const onVisibility = (): void => {
      window.clearTimeout(timer)
      if (document.visibilityState === 'visible') timer = window.setTimeout(schedule, delayAfter(current))
    }
    timer = window.setTimeout(schedule, delayAfter(current))
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [reduced, visible, count, stepMs, holdMs])

  return { ref, index: reduced ? staticIndex : index, reduced }
}
