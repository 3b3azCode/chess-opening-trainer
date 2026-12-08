import { CalendarDays, CircleHelp, Clock, Flame, Hourglass, Rocket, Timer, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { GameCategory } from '@/games/game.types'

/** Icon and tint of each time-control category (games list, filters). Generic icons, no platform artwork. */
export const TIME_CONTROL_STYLE: Readonly<Record<GameCategory | 'all', { icon: LucideIcon; tint: string }>> = {
  all: { icon: Clock, tint: 'var(--color-fg-muted)' },
  ultrabullet: { icon: Rocket, tint: '#ec4899' },
  bullet: { icon: Zap, tint: '#eab308' },
  blitz: { icon: Flame, tint: '#f97316' },
  rapid: { icon: Timer, tint: '#22c55e' },
  classical: { icon: Hourglass, tint: '#3b82f6' },
  daily: { icon: CalendarDays, tint: '#a855f7' },
  unknown: { icon: CircleHelp, tint: 'var(--color-fg-subtle)' },
}

/** Display order of the categories (fastest first). */
export const CATEGORY_ORDER: readonly GameCategory[] = ['ultrabullet', 'bullet', 'blitz', 'rapid', 'classical', 'daily', 'unknown']
