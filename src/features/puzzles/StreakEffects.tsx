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

/** How long each celebration stays mounted (its CSS timeline ends just before). */
const CELEBRATION_MS: Record<Celebration['kind'], number> = { panel: 1250, board: 2150 }

function useCurrentCelebration(kind: Celebration['kind']): Celebration | null {
  const current = useCelebration((s) => s.current)
  useEffect(() => {
    if (current === null) return
    const timer = setTimeout(() => {
      if (useCelebration.getState().current?.key === current.key) useCelebration.setState({ current: null })
    }, CELEBRATION_MS[current.kind])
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
      className="streak-chip ms-auto flex h-8 items-center gap-1.5 px-1 text-sm tabular-nums"
      title={streak.frozen ? t.frozenTitle : t.title}
      aria-label={label}
      data-testid="puzzle-streak"
      data-frozen={streak.frozen}
    >
      {streak.frozen ? (
        <SmoothIcon key="ice" icon={Snowflake} className="streak-chip-icon size-4 text-sky-300" />
      ) : (
        <span key="fire" className="streak-chip-icon">
          <FlameMark className="streak-idle block size-[18px]" />
        </span>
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

/** Original flame shapes for the big burst (viewBox 0 0 100 100). */
const FLAME = {
  outer: 'M50 4C58 22 77 34 77 60c0 20-12 34-27 34S23 80 23 60c0-14 7-23 13-30 1 10 5 16 10 18-2-14-2-30 4-44z',
  left: 'M30 56c-6-8-6-18-1-26 0 9 5 14 9 18-3 2-6 5-8 8z',
  right: 'M70 54c7-8 7-19 1-28 0 10-5 15-9 19 3 2 6 5 8 9z',
  mid: 'M50 32c6 12 17 21 17 36 0 12-8 20-17 20s-17-8-17-20c0-8 4-14 8-18 1 6 4 9 8 10-1-8-2-18 1-28z',
  core: 'M50 56c4 6 9 11 9 19 0 7-4 11-9 11s-9-4-9-11c0-5 3-9 5-11 1 4 2 5 4 6 0-4-1-9 0-14z',
} as const

const EMBERS = Array.from({ length: 16 }, (_, index) => ({
  dx: Math.round(Math.sin(index * 2.4) * 70),
  dy: -130 - ((index * 37) % 110),
  delay: 260 + ((index * 53) % 800),
  size: 3 + (index % 3) * 2,
}))

function FlameLayer({ path, tone, className = '' }: { path: string; tone: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`fx10-layer absolute inset-0 size-full ${className}`} aria-hidden="true">
      <path d={path} fill={tone} />
    </svg>
  )
}

/**
 * Every 10: a short "video" in the middle of the board (about 2 s). The fire grows from a spark,
 * flickers, turns from orange to deep red while it swells, throws embers, flashes, and the number
 * lands. Transform and opacity only; never takes clicks; still under reduced motion (index.css).
 */
export function BoardBurst() {
  const { m } = useI18n()
  const celebration = useCurrentCelebration('board')
  if (celebration === null) return null
  return (
    <div key={celebration.key} className="pointer-events-none absolute inset-0 z-30 grid place-items-center overflow-hidden" role="status" data-testid="streak-board-burst">
      <div className="fx10 relative grid size-96 place-items-center">
        <span className="fx10-dim absolute inset-[-30%] rounded-full" />
        <span className="fx10-halo absolute size-72 rounded-full" />
        <span className="fx10-ring absolute size-52 rounded-full" />
        <span className="fx10-flash absolute size-64 rounded-full" />
        {EMBERS.map((ember, index) => (
          <span
            key={index}
            className="fx10-ember absolute rounded-full"
            style={{ '--dx': `${ember.dx}px`, '--dy': `${ember.dy}px`, width: ember.size, height: ember.size, animationDelay: `${ember.delay}ms` } as CSSProperties}
          />
        ))}
        <div className="fx10-flame relative size-60">
          <FlameLayer path={FLAME.left} tone="#ea580c" className="fx10-tongue" />
          <FlameLayer path={FLAME.right} tone="#ea580c" className="fx10-tongue fx10-tongue-right" />
          <FlameLayer path={FLAME.outer} tone="#f97316" />
          <FlameLayer path={FLAME.outer} tone="#b91c1c" className="fx10-heat" />
          <FlameLayer path={FLAME.mid} tone="#fb923c" className="fx10-layer-mid" />
          <FlameLayer path={FLAME.mid} tone="#ef4444" className="fx10-layer-mid fx10-heat fx10-heat-late" />
          <FlameLayer path={FLAME.core} tone="#fde68a" className="fx10-layer-core" />
        </div>
        <span className="fx10-count absolute inset-x-0 top-[50%] text-center text-7xl font-extrabold text-white tabular-nums">{celebration.count}</span>
        <span className="fx10-label absolute bottom-10 whitespace-nowrap rounded-full px-5 py-2 text-base font-bold text-white">
          {m.puzzles.streak.cheer(celebration.count)}
        </span>
      </div>
    </div>
  )
}
