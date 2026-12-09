import { useCallback, useSyncExternalStore } from 'react'

/** Tailwind's `sm` breakpoint, inverted: phones in portrait. */
export const PHONE_QUERY = '(max-width: 639px)'

/** Below Tailwind's `lg` breakpoint: the stacked (board above panel) workspace layout. */
export const BELOW_LG_QUERY = '(max-width: 1023.98px)'

/** Live result of a CSS media query (false where matchMedia is unavailable, e.g. jsdom). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  )
}
