import { REDUCED_MOTION_QUERY } from './demo/useDemoPlayer'

/** Section ids the navigation scrolls to. */
export const SECTION_IDS = { features: 'features', howItWorks: 'how-it-works' } as const

/** Smoothly scrolls to a landing section (instantly for reduced motion) and moves focus there. */
export function scrollToSection(id: string): void {
  const target = document.getElementById(id)
  if (target === null) return
  const reduced = typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  target.focus({ preventScroll: true })
}
