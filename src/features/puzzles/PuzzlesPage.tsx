import { ArrowRight, Check, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, ExternalLink, Eye, Lightbulb, Puzzle as PuzzleIcon, RotateCcw, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useStore } from 'zustand'
import { featureTint } from '@/app/feature-colors'
import { Dropdown } from '@/components/ui/Dropdown'
import { IconTile } from '@/components/ui/IconTile'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { useI18n } from '@/i18n'
import { puzzleProgress, usePuzzleProgress } from '@/puzzles/puzzle.progress'
import { puzzleGoal } from '@/puzzles/puzzle.goal'
import { createPuzzleSession } from '@/puzzles/puzzle.session'
import type { PuzzleSession } from '@/puzzles/puzzle.session'
import { filterPuzzles, lichessPuzzleUrl, openingName, pickNextPuzzle, THEME_FILTERS } from '@/puzzles/puzzles'
import type { Difficulty, Puzzle, PuzzleFilter, ThemeFilter } from '@/puzzles/puzzles'

const DIFFICULTIES: readonly Difficulty[] = ['all', 'easy', 'medium', 'hard']
const BTN =
  'flex min-h-10 items-center justify-center gap-1.5 rounded-sm bg-fg/[0.07] px-3 text-sm font-semibold transition-colors hover:bg-fg/[0.14] max-lg:min-h-11 disabled:cursor-not-allowed disabled:opacity-40'

/** The filter is kept while the app is open, so coming back continues with the same choice. */
let lastFilter: PuzzleFilter = { difficulty: 'all', theme: 'all' }

/** /puzzles: Italian Game puzzles from the Lichess database, one at a time, with a difficulty and theme filter. */
export function PuzzlesPage() {
  const [filter, setFilter] = useState<PuzzleFilter>(lastFilter)
  const candidates = useMemo(() => filterPuzzles(filter), [filter])
  const [puzzle, setPuzzle] = useState<Puzzle | null>(() => next(candidates, null))
  /** Bumped by Retry: the same puzzle again from its first move. */
  const [round, setRound] = useState(0)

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
  return <ChessWorkspace key={`${session.state.getState().puzzle.id}:${round}`} store={session.board} panel={panel} panelClassName="glass-panel lg:w-80 xl:w-96" centerBoard />
}

function next(candidates: readonly Puzzle[], currentId: string | null): Puzzle | null {
  const attempted = new Set(Object.keys(puzzleProgress.getState().results))
  return pickNextPuzzle(candidates, attempted, currentId)
}

function EmptyState({ panel }: { panel: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-md flex-col p-4 sm:p-8">{panel}</div>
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
  const results = usePuzzleProgress((s) => s.results)
  const ids = new Set(candidates.map((p) => p.id))
  const tried = Object.keys(results).filter((id) => ids.has(id))
  const solved = tried.filter((id) => results[id] === 'solved').length

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      <header className="flex items-center gap-3 border-b border-fg/[0.08] px-4 py-3">
        <IconTile icon={PuzzleIcon} size="md" tint={featureTint('/puzzles')} />
        <h1 className="text-base font-semibold">{t.title}</h1>
      </header>

      <div className="flex flex-col gap-3 border-b border-fg/[0.08] p-4">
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
      </div>

      {session === null ? <p className="p-4 text-sm text-fg-muted">{t.empty}</p> : <PuzzleBody session={session} onNext={onNext} onRetry={onRetry} />}

      <p className="mt-auto px-4 py-3 text-[11px] text-fg-subtle">{t.source}</p>
    </div>
  )
}

function PuzzleBody({ session, onNext, onRetry }: { session: PuzzleSession; onNext: () => void; onRetry: () => void }) {
  const { m } = useI18n()
  const t = m.puzzles
  const state = useStore(session.state)
  const { puzzle, phase, wrong, clean, ply } = state
  const done = phase === 'solved' || phase === 'revealed'
  const goal = puzzleGoal(puzzle)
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
      <div className="rounded-md bg-fg/[0.05] px-3 py-3">
        <p className="text-lg font-semibold" data-testid="puzzle-goal" data-goal={goal.kind}>
          {goal.kind === 'mate' ? t.goal.mate(goal.moves) : t.goal[goal.kind]}
        </p>
        <p className="mt-0.5 text-xs text-fg-muted tabular-nums">{t.toMove(puzzle.solver === 'w', puzzle.rating)}</p>
        <p className={`mt-2 flex min-h-5 items-center gap-1.5 text-sm font-semibold ${status.tone}`} aria-live="polite" data-testid="puzzle-status" data-phase={phase}>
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
