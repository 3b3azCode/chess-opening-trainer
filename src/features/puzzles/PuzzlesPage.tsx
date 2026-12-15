import {
  ArrowRight,
  Check,
  ChessKing,
  ChessQueen,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  ExternalLink,
  Eye,
  Focus,
  Hash,
  Lightbulb,
  Minimize2,
  Puzzle as PuzzleIcon,
  RotateCcw,
  Target,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useStore } from 'zustand'
import { featureTint } from '@/app/feature-colors'
import { PieceImage } from '@/components/board/PieceImage'
import { findKingSquare } from '@/chess'
import type { Color, Square } from '@/chess'
import { Confetti } from '@/components/ui/Confetti'
import { Dropdown } from '@/components/ui/Dropdown'
import { IconTile } from '@/components/ui/IconTile'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { useActivePieceTheme } from '@/hooks/useActiveThemes'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { pieceCode } from '@/themes'
import { useI18n } from '@/i18n'
import { puzzleGoal } from '@/puzzles/puzzle.goal'
import type { PuzzleGoal } from '@/puzzles/puzzle.goal'
import { puzzleProgress, usePuzzleProgress } from '@/puzzles/puzzle.progress'
import { createPuzzleSession } from '@/puzzles/puzzle.session'
import type { PuzzleSession } from '@/puzzles/puzzle.session'
import { filterPuzzles, lichessPuzzleUrl, openingName, pickNextPuzzle, THEME_FILTERS } from '@/puzzles/puzzles'
import type { Difficulty, Puzzle, PuzzleFilter, ThemeFilter } from '@/puzzles/puzzles'
import { useFocusStore } from '@/stores/focus.store'

const DIFFICULTIES: readonly Difficulty[] = ['all', 'easy', 'medium', 'hard']
const BTN =
  'flex min-h-10 items-center justify-center gap-1.5 rounded-sm bg-fg/[0.07] px-3 text-sm font-semibold transition-colors hover:bg-fg/[0.14] max-lg:min-h-11 disabled:cursor-not-allowed disabled:opacity-40'

/** Each goal has its own icon and colour, so the task reads at a glance. */
const GOAL_LOOK: Record<PuzzleGoal['kind'], { icon: LucideIcon; tint: string }> = {
  mate: { icon: ChessKing, tint: '#f87171' },
  queen: { icon: ChessQueen, tint: '#c084fc' },
  material: { icon: Coins, tint: '#fbbf24' },
  best: { icon: Target, tint: '#38bdf8' },
}

/** The filter is kept while the app is open, so coming back continues with the same choice. */
let lastFilter: PuzzleFilter = { difficulty: 'all', theme: 'all' }

/** /puzzles: Italian Game puzzles from the Lichess database, one at a time, with a difficulty and theme filter. */
export function PuzzlesPage() {
  const [filter, setFilter] = useState<PuzzleFilter>(lastFilter)
  const candidates = useMemo(() => filterPuzzles(filter), [filter])
  const [puzzle, setPuzzle] = useState<Puzzle | null>(() => next(candidates, null))
  /** Bumped by Retry: the same puzzle again from its first move. */
  const [round, setRound] = useState(0)
  useFocusMode()

  const changeFilter = (patch: Partial<PuzzleFilter>): void => {
    const updated = { ...filter, ...patch }
    lastFilter = updated
    setFilter(updated)
    setPuzzle(next(filterPuzzles(updated), null))
  }

  const session = useMemo(
    () =>
      puzzle === null
        ? null
        : createPuzzleSession(puzzle, { onFinish: (clean) => puzzleProgress.getState().record(puzzle.id, clean ? 'solved' : 'failed') }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `round` restarts the same puzzle
    [puzzle, round],
  )
  useEffect(() => () => session?.dispose(), [session])

  const panel = (
    <PuzzlePanel
      filter={filter}
      onFilter={changeFilter}
      candidates={candidates}
      session={session}
      onNext={() => setPuzzle(next(candidates, puzzle?.id ?? null))}
      onRetry={() => setRound((value) => value + 1)}
    />
  )
  if (session === null) return <EmptyState panel={panel} />
  return (
    <ChessWorkspace
      key={`${session.state.getState().puzzle.id}:${round}`}
      store={session.board}
      panel={panel}
      panelClassName="glass-panel lg:w-80 xl:w-96"
      boardOverlay={<MateEffect session={session} />}
      evalBar={false}
      playerBars={false}
      centerBoard
    />
  )
}

/** Focus mode ends with the page, and Escape leaves it. */
function useFocusMode(): void {
  const focus = useFocusStore((s) => s.focus)
  useEffect(() => () => useFocusStore.getState().setFocus(false), [])
  useEffect(() => {
    if (!focus) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !event.defaultPrevented) useFocusStore.getState().setFocus(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [focus])
}

function next(candidates: readonly Puzzle[], currentId: string | null): Puzzle | null {
  const attempted = new Set(Object.keys(puzzleProgress.getState().results))
  return pickNextPuzzle(candidates, attempted, currentId)
}

function EmptyState({ panel }: { panel: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-md flex-col p-4 sm:p-8">{panel}</div>
}

/**
 * A checkmate that solves the puzzle: the winner's king square turns green with a crown badge, the
 * mated king's square red with the mate sign (#), and a burst of confetti. Screen readers hear
 * "Checkmate. You won".
 */
function MateEffect({ session }: { session: PuzzleSession }) {
  const { m } = useI18n()
  const solved = useStore(session.state, (s) => s.phase === 'solved')
  const snapshot = useStore(session.board, (s) => s.snapshot)
  const orientation = useStore(session.board, (s) => s.orientation)
  const winner = snapshot.status.winner
  if (!solved || !snapshot.isLive || snapshot.status.status !== 'checkmate' || winner === undefined) return null
  const loser: Color = winner === 'w' ? 'b' : 'w'
  const winnerKing = findKingSquare(snapshot.fen, winner)
  const loserKing = findKingSquare(snapshot.fen, loser)
  return (
    <>
      <Confetti />
      <div className="pointer-events-none absolute inset-0" data-testid="mate-effect">
        <p className="sr-only" role="status">
          {m.puzzles.mateWin}
        </p>
        {winnerKing !== null && <KingMark square={winnerKing} color={winner} orientation={orientation} won />}
        {loserKing !== null && <KingMark square={loserKing} color={loser} orientation={orientation} won={false} />}
      </div>
    </>
  )
}

const MARK = {
  won: { color: '#16a34a', icon: Crown },
  lost: { color: '#dc2626', icon: Hash },
} as const

/**
 * Colours the king's whole square and puts a badge on its top corner. The overlay sits above the
 * board, so the king is drawn again on top of the colour from the same piece set.
 */
function KingMark({ square, color, orientation, won }: { square: Square; color: Color; orientation: Color; won: boolean }) {
  const theme = useActivePieceTheme()
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1])
  const column = orientation === 'w' ? file : 7 - file
  const row = orientation === 'w' ? 8 - rank : rank - 1
  const look = won ? MARK.won : MARK.lost
  return (
    <div
      className="absolute"
      style={{ left: `${column * 12.5}%`, top: `${row * 12.5}%`, width: '12.5%', height: '12.5%' }}
      data-testid={won ? 'mate-winner' : 'mate-loser'}
      data-square={square}
    >
      <div className="absolute inset-0 animate-fade-in" style={{ background: look.color }}>
        <PieceImage code={pieceCode(color, 'k')} theme={theme} alt="" />
      </div>
      <span
        className="absolute right-[-11%] top-[-11%] grid aspect-square w-[32%] animate-pop place-items-center rounded-full text-white"
        style={{ background: look.color, boxShadow: '0 0 0 2px rgb(255 255 255 / 0.9), 0 3px 8px rgb(0 0 0 / 0.35)' }}
      >
        <look.icon aria-hidden="true" className="size-[58%]" strokeWidth={2.5} fill={won ? 'currentColor' : 'none'} />
      </span>
    </div>
  )
}

interface PuzzlePanelProps {
  filter: PuzzleFilter
  onFilter: (patch: Partial<PuzzleFilter>) => void
  candidates: readonly Puzzle[]
  session: PuzzleSession | null
  onNext: () => void
  onRetry: () => void
}

function PuzzlePanel({ filter, onFilter, candidates, session, onNext, onRetry }: PuzzlePanelProps) {
  const { m } = useI18n()
  const t = m.puzzles
  const focus = useFocusStore((s) => s.focus)
  const setFocus = useFocusStore((s) => s.setFocus)

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      <header className="flex items-center gap-3 border-b border-fg/[0.08] px-4 py-3">
        <IconTile icon={PuzzleIcon} size="md" tint={featureTint('/puzzles')} />
        <h1 className="text-base font-semibold">{t.title}</h1>
        {session !== null && (
          <button
            type="button"
            onClick={() => setFocus(!focus)}
            aria-pressed={focus}
            title={focus ? t.focus.exitTitle : t.focus.enterTitle}
            className="ms-auto flex min-h-9 items-center gap-1.5 rounded-sm px-2.5 text-sm font-semibold text-fg-muted transition-colors hover:bg-fg/[0.07] hover:text-fg max-lg:min-h-11"
          >
            <SmoothIcon icon={focus ? Minimize2 : Focus} className="size-4" />
            {focus ? t.focus.exit : t.focus.enter}
          </button>
        )}
      </header>

      {session === null ? <p className="p-4 text-sm text-fg-muted">{t.empty}</p> : <PuzzleBody session={session} onNext={onNext} onRetry={onRetry} />}

      {!focus && (
        <>
          <PuzzleFilters filter={filter} onFilter={onFilter} candidates={candidates} />
          <p className="mt-auto px-4 py-3 text-[11px] text-fg-subtle">{t.source}</p>
        </>
      )}
    </div>
  )
}

function PuzzleFilters({ filter, onFilter, candidates }: Pick<PuzzlePanelProps, 'filter' | 'onFilter' | 'candidates'>) {
  const { m } = useI18n()
  const t = m.puzzles
  const results = usePuzzleProgress((s) => s.results)
  const ids = new Set(candidates.map((p) => p.id))
  const tried = Object.keys(results).filter((id) => ids.has(id))
  const solved = tried.filter((id) => results[id] === 'solved').length
  return (
    <section aria-label={t.choose} className="flex flex-col gap-3 border-t border-fg/[0.08] p-4">
      <h2 className="text-xs font-semibold text-fg-muted">{t.choose}</h2>
      <div role="radiogroup" aria-label={t.difficultyLabel} className="grid grid-cols-4 gap-1 rounded-md bg-fg/[0.05] p-1">
        {DIFFICULTIES.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={filter.difficulty === d}
            onClick={() => onFilter({ difficulty: d })}
            className={`min-h-9 rounded-sm px-2 text-sm font-semibold transition-colors max-lg:min-h-11 ${filter.difficulty === d ? 'bg-elevated text-fg shadow-sm' : 'text-fg-muted hover:text-fg'}`}
          >
            {t.difficulty[d]}
          </button>
        ))}
      </div>
      <Dropdown<ThemeFilter>
        label={t.themeLabel}
        value={filter.theme}
        options={(['all', ...THEME_FILTERS] as const).map((value) => ({ value, label: t.themes[value] }))}
        onChange={(theme) => onFilter({ theme })}
      />
      <p className="text-xs text-fg-subtle tabular-nums" data-testid="puzzle-stats">
        {t.stats(solved, tried.length, candidates.length)}
      </p>
    </section>
  )
}

function PuzzleBody({ session, onNext, onRetry }: { session: PuzzleSession; onNext: () => void; onRetry: () => void }) {
  const { m } = useI18n()
  const t = m.puzzles
  const state = useStore(session.state)
  const { puzzle, phase, wrong, clean, ply } = state
  const done = phase === 'solved' || phase === 'revealed'
  const goal = puzzleGoal(puzzle)
  const look = GOAL_LOOK[goal.kind]
  useBoardShortcuts(session.board)

  const status = done
    ? phase === 'revealed'
      ? { text: t.status.revealed, tone: 'text-fg-muted', icon: Eye }
      : clean
        ? { text: t.status.solvedClean, tone: 'text-success', icon: Check }
        : { text: t.status.solvedHelped, tone: 'text-fg', icon: Check }
    : wrong
      ? { text: t.status.wrong, tone: 'text-danger', icon: X }
      : phase === 'opponent'
        ? { text: ply > 1 ? t.status.keepGoing : t.status.opponent, tone: ply > 1 ? 'text-success' : 'text-fg-muted', icon: ply > 1 ? Check : null }
        : { text: t.status.yourMove, tone: 'text-fg-muted', icon: null }

  return (
    <div className="flex flex-col gap-3 p-4">
      {/* The task first: its own colour and icon, the side to move and the rating under it. */}
      <div
        className="rounded-lg border border-[color-mix(in_srgb,var(--goal)_40%,transparent)] bg-[color-mix(in_srgb,var(--goal)_12%,transparent)] p-3"
        style={{ '--goal': look.tint } as CSSProperties}
        data-testid="puzzle-goal-card"
        data-puzzle-id={puzzle.id}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--goal)_22%,transparent)] text-[var(--goal)]">
            <SmoothIcon icon={look.icon} className="size-6" />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-semibold leading-tight" data-testid="puzzle-goal" data-goal={goal.kind}>
              {goal.kind === 'mate' ? t.goal.mate(goal.moves) : t.goal[goal.kind]}
            </p>
            <p className="mt-0.5 text-xs text-fg-muted tabular-nums">{t.toMove(puzzle.solver === 'w', puzzle.rating)}</p>
          </div>
        </div>
        <p className={`mt-3 flex min-h-5 items-center gap-1.5 text-sm font-semibold ${status.tone}`} aria-live="polite" data-testid="puzzle-status" data-phase={phase}>
          {status.icon !== null && <SmoothIcon icon={status.icon} className="size-4 shrink-0" />}
          {status.text}
        </p>
      </div>

      <MoveNavigation session={session} />

      {done ? (
        <>
          <button type="button" onClick={onNext} className="flex h-12 items-center justify-center gap-2 rounded-md bg-accent font-semibold text-on-accent transition-colors hover:bg-accent-hover" data-magnetic>
            {t.next}
            <SmoothIcon icon={ArrowRight} className="size-4 rtl:-scale-x-100" />
          </button>
          <button type="button" onClick={onRetry} className={BTN}>
            <SmoothIcon icon={RotateCcw} className="size-4" />
            {t.retry}
          </button>
          <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-fg-muted">
            <span dir="ltr">{openingName(puzzle.opening)}</span>
            <a href={lichessPuzzleUrl(puzzle.id)} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-semibold hover:text-fg">
              <SmoothIcon icon={ExternalLink} className="size-3.5" />
              {t.onLichess}
            </a>
          </p>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={session.hint} disabled={phase !== 'solving'} className={BTN}>
            <SmoothIcon icon={Lightbulb} className="size-4" />
            {t.hint}
          </button>
          <button type="button" onClick={session.reveal} className={BTN}>
            <SmoothIcon icon={Eye} className="size-4" />
            {t.solution}
          </button>
          <button type="button" onClick={onRetry} disabled={ply <= 1} className={BTN}>
            <SmoothIcon icon={RotateCcw} className="size-4" />
            {t.retry}
          </button>
          <button type="button" onClick={onNext} className={BTN}>
            {t.next}
            <SmoothIcon icon={ArrowRight} className="size-4 rtl:-scale-x-100" />
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Back and forward through the puzzle's moves (also Left / Right, Home / End), to see what the
 * opponent just played. The move shown is the one that led to the board on screen. While an
 * earlier position is shown the board takes no move; the next opponent move returns to the end.
 */
function MoveNavigation({ session }: { session: PuzzleSession }) {
  const { m } = useI18n()
  const { cursor, isLive, moves } = useStore(session.board, (s) => s.snapshot)
  const board = session.board.getState()
  const shown = cursor > 0 ? moves[cursor - 1] : undefined
  return (
    <div className="flex flex-col gap-1.5">
      <div role="group" aria-label={m.controls.moveNavigation} dir="ltr" className="flex items-center gap-1.5">
        <NavButton label={m.controls.first} icon={ChevronFirst} onClick={board.goToStart} disabled={cursor === 0} />
        <NavButton label={m.controls.previous} icon={ChevronLeft} onClick={board.goToPrevious} disabled={cursor === 0} />
        <span className="min-w-0 flex-1 truncate text-center font-mono text-sm tabular-nums" data-testid="puzzle-move">
          {shown === undefined ? m.puzzles.start : `${shown.moveNumber}${shown.color === 'w' ? '.' : '...'} ${shown.san}`}
        </span>
        <NavButton label={m.controls.next} icon={ChevronRight} onClick={board.goToNext} disabled={isLive} />
        <NavButton label={m.controls.last} icon={ChevronLast} onClick={board.goToLive} disabled={isLive} />
      </div>
      {!isLive && <p className="text-xs text-fg-muted">{m.puzzles.earlier}</p>}
    </div>
  )
}

function NavButton({ label, icon, onClick, disabled }: { label: string; icon: LucideIcon; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={`${BTN} w-11 shrink-0 px-0`}>
      <SmoothIcon icon={icon} className="size-4" />
    </button>
  )
}
