import { useEffect, useState } from 'react'

/** Seconds left before an email can be sent again (counts down once started). */
export function useCooldown(seconds: number): [number, () => void] {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return
    const timer = window.setTimeout(() => setLeft((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [left])
  return [left, () => setLeft(seconds)]
}
