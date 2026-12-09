import { BELOW_LG_QUERY } from '@/hooks/useMediaQuery'

/** Makes `useMediaQuery` report a below-lg (tablet / phone) viewport; returns the restore function. */
export function mockBelowLg(): () => void {
  const original = window.matchMedia
  window.matchMedia = ((query: string) => ({
    matches: query === BELOW_LG_QUERY,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
  return () => {
    window.matchMedia = original
  }
}

/** Dispatches a touch swipe (pointerdown then pointerup) on `element`, `dx` px horizontally. */
export function touchSwipe(element: Element, dx: number, dy = 0, durationMs = 120): void {
  const base = { pointerType: 'touch', isPrimary: true, pointerId: 3, bubbles: true }
  const down = new PointerEvent('pointerdown', { ...base, clientX: 200, clientY: 300 })
  const up = new PointerEvent('pointerup', { ...base, clientX: 200 + dx, clientY: 300 + dy })
  Object.defineProperty(up, 'timeStamp', { value: down.timeStamp + durationMs })
  element.dispatchEvent(down)
  element.dispatchEvent(up)
}
