/**
 * Puzzle streak on screen (puzzle.streak.ts):
 * - StreakBadge: in the puzzle's goal row, hidden until the first first-try solve. A big flame and
 *   the number; the flame levels up at every stage (10, 25, 50, 75, 100): new colours, more
 *   tongues, a stronger glow. A snowflake while frozen after one miss.
 * - Celebrations when a run reaches a milestone: a compact card in the panel (3, 5, 15, ...) or a
 *   short "video" over the middle of the board at every stage (the fire grows and turns from the
 *   old stage's colours to the new one's, then the number lands). Neither takes clicks; both are
 *   still under reduced motion (index.css).
 * The celebration is raised by the page when a puzzle ends (celebrateStreak), never on load or
 * when results arrive from another device. The flames and palettes are original artwork.
 */
import { Snowflake } from 'lucide-react'
import { useEffect, useId } from 'react'
import type { CSSProperties } from 'react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n } from '@/i18n'
import type { PuzzleStreak } from '@/puzzles/puzzle.streak'
import { streakTier } from '@/puzzles/puzzle.streak'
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

/** Flame shapes (viewBox 0 0 100 100). */
const FLAME = {
  outer: 'M50 4C58 22 77 34 77 60c0 20-12 34-27 34S23 80 23 60c0-14 7-23 13-30 1 10 5 16 10 18-2-14-2-30 4-44z',
  left: 'M30 56c-6-8-6-18-1-26 0 9 5 14 9 18-3 2-6 5-8 8z',
  right: 'M70 54c7-8 7-19 1-28 0 10-5 15-9 19 3 2 6 5 8 9z',
  left2: 'M22 66c-9-9-11-23-3-35 1 11 6 17 11 22-4 3-6 8-8 13z',
  right2: 'M78 64c9-9 11-24 2-36 0 12-5 18-10 23 4 3 6 8 8 13z',
  mid: 'M50 32c6 12 17 21 17 36 0 12-8 20-17 20s-17-8-17-20c0-8 4-14 8-18 1 6 4 9 8 10-1-8-2-18 1-28z',
  core: 'M50 56c4 6 9 11 9 19 0 7-4 11-9 11s-9-4-9-11c0-5 3-9 5-11 1 4 2 5 4 6 0-4-1-9 0-14z',
} as const

/** One palette per stage: below 10 orange, 10 red, 25 rose, 50 violet, 75 blue, 100 gold. */
interface FlamePalette {
  readonly base: string
  readonly tip: string
  readonly mid: string
  readonly core: string
  readonly tongue: string
  /** Glow colour (rgb triplet for rgb()). */
  readonly glow: string
}

const PALETTES: readonly FlamePalette[] = [
  { base: '#ea580c', tip: '#fbbf24', mid: '#fb923c', core: '#fde68a', tongue: '#f97316', glow: '249 115 22' },
  { base: '#b91c1c', tip: '#f97316', mid: '#ef4444', core: '#fed7aa', tongue: '#dc2626', glow: '239 68 68' },
  { base: '#9f1239', tip: '#fb7185', mid: '#f43f5e', core: '#ffe4e6', tongue: '#e11d48', glow: '244 63 94' },
  { base: '#6d28d9', tip: '#d8b4fe', mid: '#a855f7', core: '#f3e8ff', tongue: '#8b5cf6', glow: '168 85 247' },
  { base: '#1d4ed8', tip: '#7dd3fc', mid: '#3b82f6', core: '#e0f2fe', tongue: '#2563eb', glow: '59 130 246' },
  { base: '#d97706', tip: '#fef9c3', mid: '#facc15', core: '#ffffff', tongue: '#f59e0b', glow: '250 204 21' },
]

function paletteOf(tier: number): FlamePalette {
  return PALETTES[Math.max(0, Math.min(PALETTES.length - 1, tier))]!
}

/** A still flame at a stage: side tongues from stage 1, a second pair from stage 3. */
export function TieredFlame({ tier, className = '' }: { tier: number; className?: string }) {
  const id = useId()
  const p = paletteOf(tier)
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" style={{ '--glow': p.glow } as CSSProperties}>
      <defs>
        <linearGradient id={`${id}-outer`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={p.base} />
          <stop offset="1" stopColor={p.tip} />
        </linearGradient>
      </defs>
      {tier >= 3 && (
        <>
          <path d={FLAME.left2} fill={p.tongue} opacity={0.9} />
          <path d={FLAME.right2} fill={p.tongue} opacity={0.9} />
        </>
      )}
      {tier >= 1 && (
        <>
          <path d={FLAME.left} fill={p.tongue} />
          <path d={FLAME.right} fill={p.tongue} />
        </>
      )}
      <path d={FLAME.outer} fill={`url(#${id}-outer)`} />
      <path d={FLAME.mid} fill={p.mid} opacity={0.9} />
      <path d={FLAME.core} fill={p.core} />
    </svg>
  )
}

/** The run in the puzzle's goal row; nothing at all before the first first-try solve. */
export function StreakBadge({ streak }: { streak: PuzzleStreak }) {
  const { m } = useI18n()
  const t = m.puzzles.streak
  if (streak.current === 0) return null
  const tier = streakTier(streak.current)
  const label = streak.frozen ? t.frozenLabel(streak.current, streak.best) : t.label(streak.current, streak.best)
  return (
    <p
      className="streak-badge ms-auto flex shrink-0 items-center gap-1 tabular-nums"
      title={streak.frozen ? t.frozenTitle : t.title}
      aria-label={label}
      data-testid="puzzle-streak"
      data-frozen={streak.frozen}
      data-tier={tier}
    >
      {streak.frozen ? (
        <SmoothIcon key="ice" icon={Snowflake} className="streak-chip-icon size-9 text-sky-300 max-lg:size-7" />
      ) : (
        <span key={`fire-${tier}`} className="streak-chip-icon">
          <TieredFlame tier={tier} className="streak-idle streak-glow block size-12 max-lg:size-9" />
        </span>
      )}
      <span key={streak.current} aria-hidden="true" className={`streak-chip-count text-3xl font-extrabold leading-none max-lg:text-2xl ${streak.frozen ? 'text-sky-200' : 'text-fg'}`}>
        {streak.current}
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

/** 3, 5, 15, ...: a compact card that drops in under the goal row, by the badge. */
export function PanelCelebration() {
  const celebration = useCurrentCelebration('panel')
  if (celebration === null) return null
  return (
    <div key={celebration.key} className="pointer-events-none absolute inset-x-4 top-[7.6rem] z-20 flex justify-end" role="status" data-testid="streak-panel-celebration">
      <div className="streak-card relative flex items-center gap-3 rounded-2xl py-3 ps-3 pe-5">
        <span className="relative grid size-12 place-items-center">
          <Sparks radius={34} />
          <TieredFlame tier={streakTier(celebration.count)} className="streak-card-flame size-12" />
        </span>
        <span className="text-3xl font-extrabold leading-none text-fg tabular-nums">{celebration.count}</span>
      </div>
    </div>
  )
}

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
 * Every stage: a short "video" in the middle of the board (about 2 s). The fire grows from a
 * spark, flickers, swells and turns from the previous stage's colours to the new one's (new
 * colour copies fade in: opacity only), throws embers, flashes, and the number lands. Only fire
 * and the number, no words.
 */
export function BoardBurst() {
  const celebration = useCurrentCelebration('board')
  if (celebration === null) return null
  const tier = streakTier(celebration.count)
  const from = paletteOf(Math.max(0, tier - 1))
  const to = paletteOf(tier)
  return (
    <div key={celebration.key} className="pointer-events-none absolute inset-0 z-30 grid place-items-center overflow-hidden" role="status" data-testid="streak-board-burst">
      <div className="fx10 relative grid size-96 place-items-center" style={{ '--glow': to.glow } as CSSProperties}>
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
          {tier >= 3 && (
            <>
              <FlameLayer path={FLAME.left2} tone={to.tongue} className="fx10-tongue fx10-heat" />
              <FlameLayer path={FLAME.right2} tone={to.tongue} className="fx10-tongue fx10-tongue-right fx10-heat" />
            </>
          )}
          <FlameLayer path={FLAME.left} tone={from.tongue} className="fx10-tongue" />
          <FlameLayer path={FLAME.right} tone={from.tongue} className="fx10-tongue fx10-tongue-right" />
          <FlameLayer path={FLAME.left} tone={to.tongue} className="fx10-tongue fx10-heat" />
          <FlameLayer path={FLAME.right} tone={to.tongue} className="fx10-tongue fx10-tongue-right fx10-heat" />
          <FlameLayer path={FLAME.outer} tone={from.base} />
          <FlameLayer path={FLAME.outer} tone={to.base} className="fx10-heat" />
          <FlameLayer path={FLAME.mid} tone={from.mid} className="fx10-layer-mid" />
          <FlameLayer path={FLAME.mid} tone={to.mid} className="fx10-layer-mid fx10-heat fx10-heat-late" />
          <FlameLayer path={FLAME.core} tone={from.core} className="fx10-layer-core" />
          <FlameLayer path={FLAME.core} tone={to.core} className="fx10-layer-core fx10-heat" />
        </div>
        <span className="fx10-count absolute inset-x-0 top-[50%] text-center text-7xl font-extrabold text-white tabular-nums">{celebration.count}</span>
      </div>
    </div>
  )
}
