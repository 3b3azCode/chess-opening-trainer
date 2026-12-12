import { useEffect, useState } from 'react'

/** Movement in one direction before the bar reacts, so a resting finger does not make it flicker. */
const HIDE_AFTER = 14
const SHOW_AFTER = 8
/** Always shown this close to the top of the page. */
const TOP_ZONE = 24

/**
 * True while the page (`main`) is being scrolled down, false again as soon as it is scrolled up.
 * A new `resetKey` (the route) shows it again. Scrolling inside panels on the page does not count.
 */
export function useHideOnScroll(resetKey: string): boolean {
  const [hidden, setHidden] = useState(false)
  const [lastKey, setLastKey] = useState(resetKey)
  if (lastKey !== resetKey) {
    setLastKey(resetKey)
    setHidden(false)
  }

  useEffect(() => {
    // The furthest point in the current direction: distance is measured from there.
    let anchor = 0
    let down = false
    const onScroll = (event: Event): void => {
      const page = event.target
      if (!(page instanceof HTMLElement) || page.tagName !== 'MAIN') return
      // Clamped: the rubber-band effect at both ends is not a change of direction.
      const top = Math.max(0, Math.min(page.scrollTop, page.scrollHeight - page.clientHeight))
      if (top <= TOP_ZONE) {
        anchor = top
        down = false
        setHidden(false)
        return
      }
      if (down ? top > anchor : top < anchor) anchor = top
      const moved = top - anchor
      if (!down && moved > HIDE_AFTER) {
        down = true
        anchor = top
        setHidden(true)
      } else if (down && -moved > SHOW_AFTER) {
        down = false
        anchor = top
        setHidden(false)
      }
    }
    // Scroll events do not bubble; the capture phase sees them.
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', onScroll, { capture: true })
  }, [resetKey])

  return hidden
}
