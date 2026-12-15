/**
 * Magnetic buttons: an element marked `data-magnetic` leans a few pixels toward the mouse while
 * the pointer is over it, and springs back when it leaves. Only the main call-to-action buttons
 * carry the attribute.
 *
 * One delegated listener serves the whole page, so a button needs nothing but the attribute.
 * The element moves through the CSS `translate` property, which leaves `transform` (hover lift,
 * press scale) and every color transition untouched. Off for touch, pens and coarse pointers,
 * and for `prefers-reduced-motion`.
 */

/** How far the element follows the pointer, as a share of the pointer's distance from its center. */
const STRENGTH = 0.3
/** The furthest the element moves (px). */
const MAX_SHIFT = 8
/** Per frame, the share of the remaining distance covered: smooth, with a soft settle. */
const EASE = 0.2

interface Motion {
  x: number
  y: number
  targetX: number
  targetY: number
  frame: number
}

const motions = new WeakMap<HTMLElement, Motion>()
let active: HTMLElement | null = null

function step(element: HTMLElement, motion: Motion): void {
  motion.x += (motion.targetX - motion.x) * EASE
  motion.y += (motion.targetY - motion.y) * EASE
  const settled = Math.abs(motion.targetX - motion.x) < 0.05 && Math.abs(motion.targetY - motion.y) < 0.05
  if (settled) {
    motion.x = motion.targetX
    motion.y = motion.targetY
  }
  element.style.translate = motion.x === 0 && motion.y === 0 ? '' : `${motion.x.toFixed(2)}px ${motion.y.toFixed(2)}px`
  motion.frame = settled ? 0 : requestAnimationFrame(() => step(element, motion))
}

function aim(element: HTMLElement, x: number, y: number): void {
  let motion = motions.get(element)
  if (motion === undefined) {
    motion = { x: 0, y: 0, targetX: 0, targetY: 0, frame: 0 }
    motions.set(element, motion)
  }
  motion.targetX = x
  motion.targetY = y
  if (motion.frame === 0) {
    const current = motion
    current.frame = requestAnimationFrame(() => step(element, current))
  }
}

const clamp = (value: number): number => Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, value))

function release(): void {
  if (active !== null) aim(active, 0, 0)
  active = null
}

function onPointerMove(event: PointerEvent): void {
  if (event.pointerType !== 'mouse') return
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-magnetic]') : null
  if (target !== active) release()
  if (target === null || (target as HTMLButtonElement).disabled === true) return
  active = target
  // The element's own position, without the shift it already has.
  const motion = motions.get(target)
  const box = target.getBoundingClientRect()
  const centerX = box.left + box.width / 2 - (motion?.x ?? 0)
  const centerY = box.top + box.height / 2 - (motion?.y ?? 0)
  aim(target, clamp((event.clientX - centerX) * STRENGTH), clamp((event.clientY - centerY) * STRENGTH))
}

/** Starts the effect for the page; returns a function that stops it. Safe to call more than once. */
export function installMagnetic(win: Window = window): () => void {
  if (typeof win.matchMedia !== 'function') return () => undefined
  const capable = win.matchMedia('(hover: hover) and (pointer: fine)')
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)')
  const enabled = (): boolean => capable.matches && !reduced.matches
  const move = (event: PointerEvent): void => {
    if (enabled()) onPointerMove(event)
  }
  const leave = (): void => release()
  win.document.addEventListener('pointermove', move, { passive: true })
  win.document.documentElement.addEventListener('pointerleave', leave)
  win.addEventListener('blur', leave)
  return () => {
    win.document.removeEventListener('pointermove', move)
    win.document.documentElement.removeEventListener('pointerleave', leave)
    win.removeEventListener('blur', leave)
    release()
  }
}
