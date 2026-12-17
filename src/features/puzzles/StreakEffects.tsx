/**
 * Puzzle streak on screen (puzzle.streak.ts):
 * - StreakChip: hidden until the first first-try solve; a flame and the run, or a snowflake while
 *   frozen after one miss.
 * - Celebrations when a run reaches a milestone: a compact card under the panel header (3, 5, 15,
 *   ...) or a burst over the middle of the board (10, 20, ...). Both are short (about 1.2 s),
 *   never take clicks, and show only a quick fade under reduced motion (index.css).
 * The celebration is raised by the page when a puzzle ends (celebrateStreak), never on load or
 * when results arrive from another device.
 */
import { Snowflake } from 'lucide-react'
import { useEffect, useId } from 'react'
import type { CSSProperties } from 'react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n } from '@/i18n'
import type { PuzzleStreak } from '@/puzzles/puzzle.streak'
import type { Celebration } from './streak-celebration'
import { useCelebration } from './streak-celebration'

const CELEBRATION_MS = 1250

function useCurrentCelebration(kind: Celebration['kind']): Celebration | null {
  const current = useCelebration((s) => s.current)
  useEffect(() => {
    if (current === null) return
    const timer = setTimeout(() => {
      if (useCelebration.getState().current?.key === current.key) useCelebration.setState({ current: null })
    }, CELEBRATION_MS)
    return () => clearTimeout(timer)
  }, [current])
  return current?.kind === kind ? current : null
}

/** An original two-tone flame (no external art). */
export function FlameMark({ className = '' }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-outer`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#f97316" />
          <stop offset="0.6" stopColor="#fb923c" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id={`${id}-inner`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#fff7d6" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id}-outer)`} d="M12 1.8c1.6 3.4 5.4 5.9 5.4 10.6a5.4 5.4 0 0 1-10.8 0c0-2.4 1.1-4 2.4-5.3.2 1.7 1.1 2.8 2.3 3.3C11.1 7.7 10.8 4.8 12 1.8z" />
      <path fill={`url(#${id}-inner)`} d="M12 12.4c1 1.2 2.2 2 2.2 3.7a2.2 2.2 0 0 1-4.4 0c0-1.1.6-1.9 1.2-2.4.1.8.5 1.2 1 1.4 0-1.1-.1-1.9 0-2.7z" />
    </svg>
  )
}

/** The run next to the panel title; nothing at all before the first first-try solve. */
export function StreakChip({ streak }: { streak: PuzzleStreak }) {
  const { m } = useI18n()
  const t = m.puzzles.streak
  if (streak.current === 0) return null
  const label = streak.frozen ? t.frozenLabel(streak.current, streak.best) : t.label(streak.current, streak.best)
  return (
    <p
      className={`streak-chip ms-auto flex h-8 items-center gap-1.5 rounded-full ps-2 pe-3 text-sm tabular-nums ${streak.frozen ? 'streak-chip-frozen' : ''}`}
      title={streak.frozen ? t.frozenTitle : t.title}
      aria-label={label}
      data-testid="puzzle-streak"
      data-frozen={streak.frozen}
    >
      {streak.frozen ? (
        <SmoothIcon key="ice" icon={Snowflake} className="streak-chip-icon size-4 text-sky-300" />
      ) : (
        <FlameMark key="fire" className="streak-chip-icon size-[18px]" />
      )}
      <span key={streak.current} aria-hidden="true" className="streak-chip-count font-extrabold text-fg">
        {streak.current}
      </span>
      <span aria-hidden="true" className="text-xs font-medium text-fg-muted">
        {streak.frozen ? t.frozen : t.inARow}
      </span>
    </p>
  )
}

const SPARKS = Array.from({ length: 10 }, (_, index) => {
  const angle = (index / 10) * Math.PI * 2 + 0.3
  const distance = index % 2 === 0 ? 1 : 0.72
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, delay: (index % 3) * 30 }
})

function Sparks({ radius }: { radius: number }) {
  return (
    <>
      {SPARKS.map((spark, index) => (
        <span
          key={index}
          className="streak-spark"
          style={{ '--dx': `${spark.x * radius}px`, '--dy': `${spark.y * radius}px`, animationDelay: `${spark.delay}ms` } as CSSProperties}
        />
      ))}
    </>
  )
}

/** 3, 5, 15, ...: a compact card that drops in under the panel header. */
export function PanelCelebration() {
  const { m } = useI18n()
  const celebration = useCurrentCelebration('panel')
  if (celebration === null) return null
  return (
    <div key={celebration.key} className="pointer-events-none absolute inset-x-4 top-[3.35rem] z-20 flex justify-end" role="status" data-testid="streak-panel-celebration">
      <div className="streak-card relative flex items-center gap-3.5 rounded-2xl py-3.5 ps-4 pe-6">
        <span className="relative grid size-12 place-items-center">
          <Sparks radius={34} />
          <FlameMark className="streak-card-flame size-12" />
        </span>
        <span className="flex flex-col">
          <span className="text-3xl font-extrabold leading-none text-fg tabular-nums">{celebration.count}</span>
          <span className="mt-1 text-xs font-semibold text-fg-muted">{m.puzzles.streak.cheer(celebration.count)}</span>
        </span>
      </div>
    </div>
  )
}

/** Every 10: a quick burst in the middle of the board. */
export function BoardBurst() {
  const { m } = useI18n()
  const celebration = useCurrentCelebration('board')
  if (celebration === null) return null
  return (
    <div key={celebration.key} className="pointer-events-none absolute inset-0 z-30 grid place-items-center" role="status" data-testid="streak-board-burst">
      <div className="streak-burst relative grid place-items-center">
        <span className="streak-ring" />
        <span className="streak-ring streak-ring-late" />
        <Sparks radius={120} />
        <FlameMark className="streak-burst-flame relative size-36" />
        <span className="streak-burst-count absolute inset-x-0 top-[57%] text-center text-5xl font-extrabold text-white tabular-nums">{celebration.count}</span>
        <span className="streak-burst-label absolute top-full mt-1 whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold text-white">
          {m.puzzles.streak.cheer(celebration.count)}
        </span>
      </div>
    </div>
  )
}
