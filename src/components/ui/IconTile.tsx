import type { CSSProperties } from 'react'
import type { LucideIcon } from 'lucide-react'
import { SmoothIcon } from './SmoothIcon'

const SIZES = {
  sm: { tile: 'size-8 rounded-lg', icon: 'size-4' },
  md: { tile: 'size-9 rounded-lg', icon: 'size-5' },
  lg: { tile: 'size-12 rounded-xl', icon: 'size-6' },
} as const

/**
 * The app's one way to show a picture-like icon: a line icon on a quiet tinted tile. Decorative.
 * Green (the accent) by default, as in the page headers; `tint` gives a section its own colour
 * (see FEATURE_TINT) so cards for different sections can be told apart.
 */
export function IconTile({ icon, size = 'lg', tint }: { icon: LucideIcon; size?: keyof typeof SIZES; tint?: string | undefined }) {
  const style = { '--tile': tint ?? 'var(--color-accent)' } as CSSProperties
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`grid shrink-0 place-items-center border border-[color-mix(in_srgb,var(--tile)_28%,transparent)] bg-[color-mix(in_srgb,var(--tile)_12%,transparent)] text-[var(--tile)] ${SIZES[size].tile}`}
    >
      <SmoothIcon icon={icon} className={SIZES[size].icon} strokeWidth={1.75} />
    </span>
  )
}
