import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installMagnetic } from '@/utils/magnetic'

let frames: FrameRequestCallback[] = []
const runFrames = (count = 200): void => {
  for (let i = 0; i < count && frames.length > 0; i += 1) {
    const queue = frames
    frames = []
    queue.forEach((callback) => callback(0))
  }
}

function media(queries: Record<string, boolean>) {
  return (query: string) => ({ matches: queries[query] ?? false }) as MediaQueryList
}

function pointer(target: Element, x: number, y: number, pointerType = 'mouse'): void {
  const event = new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  target.dispatchEvent(event)
}

function button(): HTMLButtonElement {
  const element = document.createElement('button')
  element.dataset.magnetic = ''
  element.innerHTML = '<span>Start</span>'
  element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 40, right: 100, bottom: 40, x: 0, y: 0, toJSON: () => ({}) })
  document.body.append(element)
  return element
}

const shift = (element: HTMLElement): number[] => (element.style.translate === '' ? [0, 0] : element.style.translate.split(' ').map((part) => Number.parseFloat(part)))

describe('magnetic buttons', () => {
  let stop: () => void = () => undefined
  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  })
  afterEach(() => {
    stop()
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('leans toward the mouse, never more than 8 px, and returns when the pointer leaves', () => {
    window.matchMedia = media({ '(hover: hover) and (pointer: fine)': true })
    stop = installMagnetic()
    const element = button()
    pointer(element.firstElementChild as Element, 70, 30) // 20 px right of, 10 px below the center
    runFrames()
    expect(shift(element)).toEqual([6, 3])
    pointer(element, 400, 30) // far right: capped
    runFrames()
    expect(shift(element)[0]).toBeLessThanOrEqual(8)
    pointer(document.body, 500, 500)
    runFrames()
    expect(element.style.translate).toBe('')
  })

  it('stays still for touch, without a fine pointer, with reduced motion and when disabled', () => {
    window.matchMedia = media({ '(hover: hover) and (pointer: fine)': true })
    stop = installMagnetic()
    const element = button()
    pointer(element, 90, 30, 'touch')
    element.disabled = true
    pointer(element, 90, 30)
    runFrames()
    expect(element.style.translate).toBe('')
    stop()

    for (const queries of [{} as Record<string, boolean>, { '(hover: hover) and (pointer: fine)': true, '(prefers-reduced-motion: reduce)': true }]) {
      window.matchMedia = media(queries)
      stop = installMagnetic()
      const other = button()
      pointer(other, 90, 30)
      runFrames()
      expect(other.style.translate).toBe('')
      stop()
    }
  })
})
