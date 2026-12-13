import { useLayoutEffect, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { rasterizePiece } from '@/components/board/piece-raster'

interface SmoothIconProps {
  icon: LucideIcon
  /** Size and colour classes, as on the icon itself. */
  className?: string
  strokeWidth?: number
  /** Solid shape instead of an outline (the play triangle). */
  filled?: boolean
  /** A colour from data; otherwise the text colour is used. */
  color?: string | undefined
}

/**
 * A decorative line icon with fully smoothed edges (see piece-raster.ts). The icon is drawn once at
 * its pixel size and used as a mask, so it still takes the text colour. Until the picture is
 * ready, or where there is no canvas, the normal SVG icon is shown.
 */
export function SmoothIcon({ icon: Icon, className = '', strokeWidth, filled = false, color }: SmoothIconProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [mask, setMask] = useState<{ icon: LucideIcon; url: string } | null>(null)

  useLayoutEffect(() => {
    const holder = ref.current
    const svg = holder?.querySelector('svg')
    if (holder === null || svg == null || typeof ResizeObserver === 'undefined') return
    const source = `data:image/svg+xml,${encodeURIComponent(svg.outerHTML)}`
    let alive = true
    let shown = 0
    const update = (): void => {
      const size = Math.round(holder.offsetWidth * window.devicePixelRatio)
      if (size === 0 || size === shown) return
      shown = size
      void rasterizePiece(source, size, 'plain').then((url) => {
        if (alive && url !== null && size === shown) setMask({ icon: Icon, url })
      })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(holder)
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [Icon, strokeWidth, filled])

  const ready = mask !== null && mask.icon === Icon
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`smooth-icon shrink-0 ${className}`}
      style={ready ? { color, backgroundColor: 'currentColor', maskImage: `url(${mask.url})`, maskSize: '100% 100%', forcedColorAdjust: 'none' } : { color }}
    >
      {!ready && <Icon className="block size-full" fill={filled ? 'currentColor' : 'none'} {...(strokeWidth === undefined ? {} : { strokeWidth })} />}
    </span>
  )
}
