import { useCallback, useEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { REDUCED_MOTION_QUERY } from './useDemoPlayer'

/**
 * Index that advances on its own while the element is visible, until the visitor picks one:
 * from then on the visitor is in control. Reduced motion never advances automatically.
 */
export function useAutoCycle<T extends Element>(count: number, stepMs: number, initial = 0) {
  const ref = useRef<T>(null)
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY)
  const [index, setIndex] = useState(initial)
  const [manual, setManual] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (element === null) return
    if (typeof IntersectionObserver !== 'function') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false), { threshold: 0.25 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (manual || reduced || !visible || count < 2) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setIndex((current) => (current + 1) % count)
    }, stepMs)
    return () => window.clearInterval(timer)
  }, [manual, reduced, visible, count, stepMs])

  const select = useCallback((next: number) => {
    setManual(true)
    setIndex(next)
  }, [])

  return { ref, index, select, manual }
}
