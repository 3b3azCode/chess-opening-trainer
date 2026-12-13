import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useState } from 'react'

interface RingProps {
  /** 0 to 100. */
  value: number
  size: number
  color: string
  /** Turning arc without a value (the engine is still starting). */
  busy?: boolean
  children?: ReactNode
}

/** Circular gauge that sweeps to its value. Plain CSS (.ring-gauge): its edges stay smooth at any size. */
export function Ring({ value, size, color, busy = false, children }: RingProps) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(id)
  }, [value])
  return (
    <span className="relative grid place-items-center" style={{ width: size, height: size }}>
      <span
        aria-hidden="true"
        className={`ring-gauge absolute inset-0 ${busy ? 'animate-spin motion-reduce:animate-none' : ''}`}
        style={{ '--ring': busy ? 25 : shown, '--ring-color': color } as CSSProperties}
      />
      {children}
    </span>
  )
}
