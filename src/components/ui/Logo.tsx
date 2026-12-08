import { useId } from 'react'
import type { ReactNode } from 'react'

/** The rook silhouette shared by the logo and the startup splash (48x48 coordinate space). */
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
 * App logo: a chess rook (castle) on an emerald tile. Original artwork (no third-party assets), drawn as SVG so it
 * stays crisp at any size. `public/favicon.svg` is the same mark.
 */
export function Logo({ size = 40, className }: { size?: number; className?: string }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Opening Trainer" className={className}>
      <defs>
        <linearGradient id={`${id}-bg`} x1="8" y1="2" x2="40" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7ee8ae" />
          <stop offset="1" stopColor="#1f9d63" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="24" y1="0" x2="24" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#${id}-bg)`} />
      <rect width="48" height="26" rx="13" fill={`url(#${id}-shine)`} />
      <g fill="#06281a">
        <RookShape />
      </g>
      <g fill="#46c98a">
        <path d="M21.2 33.8v-5.2a2.8 2.8 0 0 1 5.6 0v5.2Z" />
        <rect x="15.9" y="23.6" width="16.2" height="1.1" rx=".55" />
        <rect x="23.45" y="9.2" width="1.1" height="4" rx=".55" opacity="0" />
      </g>
    </svg>
  )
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
