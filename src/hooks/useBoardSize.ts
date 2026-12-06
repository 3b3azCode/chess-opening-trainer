import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'

/** Matches Tailwind's `lg` breakpoint: from here on the board column is height-constrained. */
export const WIDE_LAYOUT_QUERY = '(min-width: 1024px)'

export interface BoardSizeOptions {
  /** Width taken next to the board inside the stage (e.g. evaluation bar + gap). */
  readonly reservedWidth: number
  /** Height taken above and below the board inside the stage (player bars + gaps). */
  readonly reservedHeight: number
  readonly minSize?: number
  /** Used before the first measurement and where ResizeObserver is unavailable (jsdom). */
  readonly fallbackSize?: number
}

/**
 * Computes the largest square board that fits the stage element.
 * Wide layouts fit both width and height (no page scroll); narrow layouts
 * stack vertically, so only the width limits the board.
 */
export function computeBoardSize(
  stageWidth: number,
  stageHeight: number,
  isWide: boolean,
  options: BoardSizeOptions,
): number {
  const byWidth = stageWidth - options.reservedWidth
  const byHeight = isWide ? stageHeight - options.reservedHeight : Number.POSITIVE_INFINITY
  return Math.max(options.minSize ?? 160, Math.floor(Math.min(byWidth, byHeight)))
}

export function useBoardSize(stageRef: RefObject<HTMLElement | null>, options: BoardSizeOptions): number {
  const { reservedWidth, reservedHeight, minSize, fallbackSize = 480 } = options
  const [size, setSize] = useState(fallbackSize)

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (stage === null || typeof ResizeObserver === 'undefined') return
    const media = window.matchMedia(WIDE_LAYOUT_QUERY)

    const measure = (): void => {
      const next = computeBoardSize(stage.clientWidth, stage.clientHeight, media.matches, {
        reservedWidth,
        reservedHeight,
        ...(minSize !== undefined ? { minSize } : {}),
      })
      setSize((current) => (current === next ? current : next))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    media.addEventListener('change', measure)
    return () => {
      observer.disconnect()
      media.removeEventListener('change', measure)
    }
  }, [stageRef, reservedWidth, reservedHeight, minSize])

  return size
}
