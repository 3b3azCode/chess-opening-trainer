import type { LucideIcon } from 'lucide-react'
import { SmoothIcon } from './SmoothIcon'

const SIZES = {
  sm: { tile: 'size-8 rounded-lg', icon: 'size-4' },
  md: { tile: 'size-9 rounded-lg', icon: 'size-5' },
  lg: { tile: 'size-12 rounded-xl', icon: 'size-6' },
} as const

/** The app's one way to show a picture-like icon: a line icon on a quiet accent tile. Decorative. */
export function IconTile({ icon, size = 'lg' }: { icon: LucideIcon; size?: keyof typeof SIZES }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center border border-secondary/20 bg-secondary/10 text-secondary ${SIZES[size].tile}`}>
      <SmoothIcon icon={icon} className={SIZES[size].icon} strokeWidth={1.75} />
    </span>
  )
}
