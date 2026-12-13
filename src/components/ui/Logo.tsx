import { useRef } from 'react'
import type { ReactNode } from 'react'
import { usePieceSource } from '@/components/board/usePieceSource'

/** The rook silhouette of the logo, for the startup splash (48x48 coordinate space). */
function RookShape() {
  return (
    <>
      <rect x="13" y="9" width="6" height="7" rx="1" />
      <rect x="21" y="9" width="6" height="7" rx="1" />
      <rect x="29" y="9" width="6" height="7" rx="1" />
      <rect x="13" y="16" width="22" height="4.2" rx="1.2" />
      <path d="M16.6 20.2h14.8l1.9 13.6H14.7Z" />
      <rect x="11.5" y="33.8" width="25" height="3.6" rx="1.3" />
      <rect x="9.5" y="37.4" width="29" height="3.6" rx="1.5" />
    </>
  )
}

/**
 * App logo: a chess rook (castle) on an emerald tile. Original artwork (no third-party assets), the
 * same file as the browser tab icon, drawn at its exact pixel size so its edges are smooth.
 */
export function Logo({ size = 40, className }: { size?: number; className?: string }) {
  const ref = useRef<HTMLImageElement>(null)
  const src = usePieceSource(ref, '/favicon.svg', 'plain')
  return <img ref={ref} src={src} width={size} height={size} alt="Opening Trainer" draggable={false} className={className} />
}

/**
 * The logo's rook alone, as one solid shape (no tile, no inner details), cropped to its bounds.
 * `className` styles the silhouette; `children` are drawn on top in the same coordinates.
 */
export function RookGlyph({ className, shapeClassName, children }: { className?: string; shapeClassName?: string; children?: ReactNode }) {
  return (
    <svg viewBox="8 7.5 32 35" className={className} aria-hidden="true" overflow="visible">
      <g className={shapeClassName}>
        <RookShape />
      </g>
      {children}
    </svg>
  )
}
