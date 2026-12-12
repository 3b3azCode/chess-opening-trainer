import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useActivityStore, useDayStreak } from '@/stores/activity.store'

const CELEBRATION_MS = 2600

/** Original drawing: outer flame, inner flame, core. */
function Flame({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 32 40" className={className} aria-hidden="true">
      <path className="flame-outer" fill="#f97316" d="M17 1c1 7 11 12 11 23a12 12 0 0 1-24 1c0-6 3-9 5-13 1 3 2 4 4 5 1-6 1-11 4-16Z" />
      <path className="flame-inner" fill="#fbbf24" d="M17 14c0 5 6 7 6 13a7 7 0 0 1-14 0c0-3 2-5 3-7 1 1 1 2 2 2 2-2 2-5 3-8Z" />
      <path fill="#fef3c7" d="M16 25c1 2 3 3 3 6a3 3 0 0 1-6 0c0-3 2-4 3-6Z" />
    </svg>
  )
}

/**
 * The day streak at the top centre of the app. Only there once today has a real action (an opening
 * viewed, training, a game, an analysis); the action that lights it also gets a short celebration.
 * `bar` is the in-flow version for the phone top bar.
 */
export function StreakFlame({ variant }: { variant: 'floating' | 'bar' }) {
  const { m } = useI18n()
  const { current, activeToday } = useDayStreak()
  if (!activeToday) return null
  const label = m.streak.label(current)
  return (
    <Link
      to="/progress"
      aria-label={label}
      title={label}
      data-testid={`streak-${variant}`}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-orange-500/40 bg-panel px-2.5 text-sm font-extrabold tabular-nums shadow-md transition-colors hover:bg-elevated ${
        variant === 'floating' ? 'animate-pop max-md:hidden' : 'md:hidden'
      }`}
    >
      <Flame className="flame h-5 w-4" />
      <span>{current}</span>
    </Link>
  )
}

/** Shown once, when the first action of the day lights the flame. Decorative: it never takes clicks. */
export function StreakCelebration() {
  const { m } = useI18n()
  const { current } = useDayStreak()
  const lit = useActivityStore((state) => state.lit)
  // Whatever was lit before this page part existed is not celebrated again.
  const [seen, setSeen] = useState(lit)
  useEffect(() => {
    if (lit === seen) return
    const timer = setTimeout(() => setSeen(lit), CELEBRATION_MS)
    return () => clearTimeout(timer)
  }, [lit, seen])
  if (lit === seen) return null
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[12%] z-30 flex justify-center" role="status" data-testid="streak-celebration">
      <div className="streak-celebration flex flex-col items-center gap-1 rounded-3xl border border-orange-500/40 bg-panel px-10 py-6 shadow-lg">
        <Flame className="flame h-24 w-20" />
        <p className="text-4xl font-extrabold tabular-nums leading-none">{current}</p>
        <p className="text-sm font-semibold text-fg-muted">{m.streak.title(current)}</p>
      </div>
    </div>
  )
}
