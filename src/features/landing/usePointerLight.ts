import { useEffect } from 'react'
import type { RefObject } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { REDUCED_MOTION_QUERY } from './demo/useDemoPlayer'

/**
 * Moves every `.land-light` layer inside the page to the mouse. Positions are viewport pixels, so
 * the light stays under the pointer while the page scrolls and all layers line up. They are set
 * on the layers themselves, not on the page, to avoid restyling the whole document.
 */
export function usePointerLight(pageRef: RefObject<HTMLElement | null>): void {
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY)
  useEffect(() => {
    const page = pageRef.current
    if (page === null || reduced) return
    const onMove = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse') return
      for (const layer of page.querySelectorAll<HTMLElement>('.land-light')) {
        layer.style.setProperty('--light-x', `${event.clientX}px`)
        layer.style.setProperty('--light-y', `${event.clientY}px`)
      }
    }
    page.addEventListener('pointermove', onMove, { passive: true })
    return () => page.removeEventListener('pointermove', onMove)
  }, [pageRef, reduced])
}
