import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'
import { rasterizedPiece, rasterizePiece } from './piece-raster'
import type { Finish } from './piece-raster'

/** Source for a piece or badge <img>: its smooth picture at the size it is shown, the SVG until that is ready. */
export function usePieceSource(ref: RefObject<HTMLImageElement | null>, url: string, finish: Finish = 'piece'): string {
  const [picture, setPicture] = useState<{ url: string; src: string } | null>(null)

  useLayoutEffect(() => {
    const image = ref.current
    if (image === null || typeof ResizeObserver === 'undefined') return
    let alive = true
    let shown = 0
    const update = (): void => {
      // offsetWidth ignores transforms: a piece on a tilted or moving board keeps its real size.
      const size = Math.round(image.offsetWidth * window.devicePixelRatio)
      if (size === 0 || size === shown) return
      shown = size
      const done = rasterizedPiece(url, size)
      if (done !== null) {
        setPicture({ url, src: done })
        return
      }
      void rasterizePiece(url, size, finish).then((src) => {
        if (alive && src !== null && size === shown) setPicture({ url, src })
      })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(image)
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [ref, url, finish])

  return picture !== null && picture.url === url ? picture.src : url
}
