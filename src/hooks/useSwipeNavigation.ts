import { useEffect } from 'react'
import type { RefObject } from 'react'

export interface SwipeHandlers {
  onPrevious: () => void
  onNext: () => void
}

/** Minimum horizontal travel (px), dominance over vertical travel, and maximum duration (ms). */
export const SWIPE = { minDistance: 56, dominance: 1.6, maxDuration: 700 } as const

/** Elements a swipe may not start on: the board, form fields, and anything marked or scrolling sideways. */
function blocked(target: EventTarget | null, root: HTMLElement): boolean {
  for (let node = target instanceof Element ? target : null; node !== null && node !== root; node = node.parentElement) {
    if (node.hasAttribute('data-swipe-ignore')) return true
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement) return true
    if (node instanceof HTMLElement && node.scrollWidth > node.clientWidth + 1) {
      const overflow = getComputedStyle(node).overflowX
      if (overflow === 'auto' || overflow === 'scroll') return true
    }
  }
  return false
}

/**
 * Touch swipe navigation on `ref` (outside the chessboard): swipe left = next move, swipe right =
 * previous move. The direction follows the board and the navigation bar, which are left-to-right
 * in every language. Only touch pointers count; vertical scrolling stays native (the element should
 * use `touch-action: pan-y`, and a vertical pan cancels the gesture). Disabled when `enabled` is false.
 */
export function useSwipeNavigation(ref: RefObject<HTMLElement | null>, handlers: SwipeHandlers, enabled: boolean): void {
  const { onPrevious, onNext } = handlers
  useEffect(() => {
    const root = ref.current
    if (!enabled || root === null) return
    let start: { id: number; x: number; y: number; t: number } | null = null
    const down = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || !event.isPrimary || blocked(event.target, root)) {
        start = null
        return
      }
      start = { id: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp }
    }
    const up = (event: PointerEvent) => {
      if (start === null || event.pointerId !== start.id) return
      const dx = event.clientX - start.x
      const dy = event.clientY - start.y
      const quick = event.timeStamp - start.t <= SWIPE.maxDuration
      start = null
      if (!quick || Math.abs(dx) < SWIPE.minDistance || Math.abs(dx) < SWIPE.dominance * Math.abs(dy)) return
      if (dx < 0) onNext()
      else onPrevious()
    }
    const cancel = () => {
      start = null
    }
    root.addEventListener('pointerdown', down)
    root.addEventListener('pointerup', up)
    root.addEventListener('pointercancel', cancel)
    return () => {
      root.removeEventListener('pointerdown', down)
      root.removeEventListener('pointerup', up)
      root.removeEventListener('pointercancel', cancel)
    }
  }, [ref, enabled, onPrevious, onNext])
}
