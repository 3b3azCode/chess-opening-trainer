import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

/**
 * Fades its content up the first time it scrolls into view. Without IntersectionObserver (or if
 * it never reports) the content is simply shown. Reduced motion collapses the transition.
 */
export function Reveal({ children, className = '', delay = 0, as: Tag = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: 'div' | 'li' | 'section' }) {
  const ref = useRef<HTMLDivElement & HTMLLIElement>(null)
  const [shown, setShown] = useState(typeof IntersectionObserver !== 'function')
  useEffect(() => {
    const element = ref.current
    if (shown || element === null) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting === true) setShown(true)
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [shown])
  return (
    <Tag ref={ref} data-reveal="" data-in={shown ? '' : undefined} className={className} style={delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  )
}
