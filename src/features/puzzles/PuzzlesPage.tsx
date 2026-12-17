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
  ExternalLink,
  Eye,
  Focus,
  Lightbulb,
  Minimize2,
  Puzzle as PuzzleIcon,
  RotateCcw,
  Target,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useStore } from 'zustand'
import { featureTint } from '@/app/feature-colors'
import { Dropdown } from '@/components/ui/Dropdown'
import { IconTile } from '@/components/ui/IconTile'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { MoveClassificationOverlay } from '@/components/training/MoveClassificationOverlay'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { useI18n } from '@/i18n'
import { puzzleGoal } from '@/puzzles/puzzle.goal'
import type { PuzzleGoal } from '@/puzzles/puzzle.goal'
import { puzzleProgress, usePuzzleProgress } from '@/puzzles/puzzle.progress'
import { puzzleStreak } from '@/puzzles/puzzle.streak'
import { BoardBurst, PanelCelebration, StreakBadge } from './StreakEffects'
import { celebrateStreak } from './streak-celebration'
import { createPuzzleSession } from '@/puzzles/puzzle.session'
import type { PuzzleSession } from '@/puzzles/puzzle.session'
import { filterPuzzles, lichessPuzzleUrl, loadPuzzleSelection, openingName, pickNextPuzzle, PUZZLE_OPENINGS, THEME_FILTERS } from '@/puzzles/puzzles'
import type { Difficulty, Puzzle, PuzzleFilter, PuzzleOpening, ThemeFilter } from '@/puzzles/puzzles'
import { useFocusStore } from '@/stores/focus.store'

const DIFFICULTIES: readonly Difficulty[] = ['all', 'easy', 'medium', 'hard']
/**
 * Each difficulty has its colour (teal, amber, rose: not green, which is kept for the main buttons).
 * "All" stays the app's gold of a selected item.
 */
const DIFFICULTY_TINT: Record<Difficulty, string> = {
  all: 'var(--color-secondary)',
  easy: '#2dd4bf',
  medium: '#fbbf24',
  hard: '#fb7185',
}
/** Secondary actions: quiet text buttons that light up on hover. */
const GHOST =
  'flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-fg-muted transition-[color,background-color,transform] duration-150 hover:bg-fg/[0.07] hover:text-fg active:scale-[0.97] max-lg:min-h-11 disabled:pointer-events-none disabled:opacity-35'

/** Each goal has its own icon and colour, so the task reads at a glance. */
const GOAL_LOOK: Record<PuzzleGoal['kind'], { icon: LucideIcon; tint: string }> = {
  mate: { icon: ChessKing, tint: '#f87171' },
  queen: { icon: ChessQueen, tint: '#c084fc' },
  material: { icon: Coins, tint: '#fbbf24' },
  best: { icon: Target, tint: '#38bdf8' },
}

/** The filter is kept while the app is open, so coming back continues with the same choice. */
let lastFilter: PuzzleFilter = { opening: 'all', difficulty: 'all', theme: 'all' }

/**
 * /puzzles: opening puzzles from the Lichess database, one at a time, with an opening, difficulty and
 * theme filter. Only the chosen opening's puzzle files are downloaded (each opening is its own chunk).
 */
export function PuzzlesPage() {
  const [filter, setFilter] = useState<PuzzleFilter>(lastFilter)
  /** The loaded puzzles of the chosen opening (all openings for "all"); null while they download. */
  const [pool, setPool] = useState<{ opening: PuzzleOpening; puzzles: readonly Puzzle[] } | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const puzzles = pool !== null && pool.opening === filter.opening ? pool.puzzles : null
  const candidates = useMemo(() => (puzzles === null ? [] : filterPuzzles(filter, puzzles)), [filter, puzzles])
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  /** Bumped by Retry: the same puzzle again from its first move. */
  const [round, setRound] = useState(0)
  const [attempt, setAttempt] = useState(0)
  useFocusMode()

  useEffect(() => {
    let alive = true
    setLoadFailed(false)
    loadPuzzleSelection(filter.opening).then(
      (loadedPuzzles) => {
        if (!alive) return
        setPool({ opening: filter.opening, puzzles: loadedPuzzles })
        setPuzzle((current) =>
          current !== null && loadedPuzzles.includes(current) ? current : next(filterPuzzles(lastFilter, loadedPuzzles), null),
        )
      },
      () => {
        if (alive) setLoadFailed(true)
      },
    )
    return () => {
      alive = false
    }
  }, [filter.opening, attempt])

  const changeFilter = (patch: Partial<PuzzleFilter>): void => {
    const updated = { ...filter, ...patch }
    lastFilter = updated
    setFilter(updated)
    // Another opening: its puzzles load first (the effect above picks the puzzle then).
    if (updated.opening !== filter.opening) setPuzzle(null)
    else if (puzzles !== null) setPuzzle(next(filterPuzzles(updated, puzzles), null))
  }

  const session = useMemo(
    () =>
      puzzle === null
        ? null
        : createPuzzleSession(puzzle, {
            onFinish: (clean) => {
              const progress = puzzleProgress.getState()
              // Only a first attempt moves the streak (and may earn a celebration).
              if (progress.records[puzzle.id] === undefined) celebrateStreak(puzzleStreak(progress.records), clean)
              progress.record(puzzle.id, clean ? 'solved' : 'failed')
            },
          }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `round` restarts the same puzzle
    [puzzle, round],
  )
  useEffect(() => () => session?.dispose(), [session])
  const soundFor = useCallback(() => session?.takeSoundCue(), [session])

  const panel = (
    <PuzzlePanel
      filter={filter}
      onFilter={changeFilter}
      candidates={candidates}
      loading={puzzles === null}
      loadFailed={loadFailed}
      onRetryLoad={() => setAttempt((value) => value + 1)}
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
      evalBar={false}
      playerBars={false}
      centerBoard
      soundFor={soundFor}
      boardOverlay={
        <>
          <WrongMoveBadge session={session} />
          <BoardBurst />
        </>
      }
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

/** A red cross on the square where a wrong move landed, while that move is on the board. */
function WrongMoveBadge({ session }: { session: PuzzleSession }) {
  const { m } = useI18n()
  const square = useStore(session.state, (s) => s.wrongSquare)
  const orientation = useStore(session.board, (s) => s.orientation)
  if (square === null) return null
  return <MoveClassificationOverlay key={square} square={square} orientation={orientation} kind="miss" label={m.puzzles.status.wrong} />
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
  /** The chosen opening's puzzles are still downloading. */
  loading: boolean
  loadFailed: boolean
  onRetryLoad: () => void
  session: PuzzleSession | null
  onNext: () => void
  onRetry: () => void
}

function PuzzlePanel({ filter, onFilter, candidates, loading, loadFailed, onRetryLoad, session, onNext, onRetry }: PuzzlePanelProps) {
  const { m } = useI18n()
  const t = m.puzzles
  const focus = useFocusStore((s) => s.focus)
  const setFocus = useFocusStore((s) => s.setFocus)

  return (
    <div className="relative flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      <PanelCelebration />
      <header className="flex items-center gap-3 px-4 pb-1 pt-3">
        <IconTile icon={PuzzleIcon} size="md" tint={featureTint('/puzzles')} />
        <h1 className="text-base font-semibold">{t.title}</h1>
        {session !== null && (
          <button
            type="button"
            onClick={() => setFocus(!focus)}
            aria-pressed={focus}
            title={focus ? t.focus.exitTitle : t.focus.enterTitle}
            className={`ms-auto flex min-h-9 items-center gap-1.5 rounded-sm px-2.5 text-sm font-semibold text-fg-muted transition-colors hover:bg-fg/[0.07] hover:text-fg max-lg:min-h-11`}
          >
            <SmoothIcon icon={focus ? Minimize2 : Focus} className="size-4" />
            {focus ? t.focus.exit : t.focus.enter}
          </button>
        )}
      </header>

      {session !== null ? (
        <PuzzleBody session={session} onNext={onNext} onRetry={onRetry} />
      ) : loadFailed ? (
        <div className="flex flex-col items-start gap-2 p-4 text-sm text-fg-muted" role="alert">
          {t.loadFailed}
          <button type="button" onClick={onRetryLoad} className={GHOST}>
            <SmoothIcon icon={RotateCcw} className="size-4" />
            {t.tryAgain}
          </button>
        </div>
      ) : (
        <p className="p-4 text-sm text-fg-muted" role="status" data-testid="puzzle-loading">
          {loading ? t.loading : t.empty}
        </p>
      )}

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
  const selected = Math.max(0, DIFFICULTIES.indexOf(filter.difficulty))
  const share = candidates.length === 0 ? 0 : solved / candidates.length
  return (
    <section aria-label={t.choose} className="mx-4 mb-2 mt-1 flex flex-col gap-3 rounded-2xl bg-fg/[0.035] p-3">
      <h2 className="px-1 text-xs font-semibold text-fg-subtle">{t.choose}</h2>
      <Dropdown<PuzzleOpening>
        label={t.openingLabel}
        value={filter.opening}
        options={(['all', ...PUZZLE_OPENINGS] as const).map((value) => ({ value, label: t.openings[value] ?? value }))}
        onChange={(opening) => onFilter({ opening })}
      />
      {/* The selected difficulty: one gold pill that slides to it. */}
      <div
        role="radiogroup"
        aria-label={t.difficultyLabel}
        className="relative grid grid-cols-4 rounded-xl bg-fg/[0.05] p-1"
        style={{ '--pill': DIFFICULTY_TINT[filter.difficulty] } as CSSProperties}
      >
        {/* The selected difficulty: one pill in its colour that slides to it. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 w-[calc((100%-0.5rem)/4)] rounded-lg bg-[color-mix(in_srgb,var(--pill)_16%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--pill)_35%,transparent)] transition-[inset-inline-start,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ insetInlineStart: `calc(0.25rem + ${selected} * (100% - 0.5rem) / 4)` }}
        />
        {DIFFICULTIES.map((d) => {
          const active = filter.difficulty === d
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onFilter({ difficulty: d })}
              style={{ '--tint': DIFFICULTY_TINT[d] } as CSSProperties}
              className={`group relative flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-1.5 text-sm font-semibold transition-colors duration-200 max-lg:min-h-11 ${active ? 'text-[color-mix(in_srgb,var(--tint)_75%,var(--color-fg))]' : 'text-fg-muted hover:text-fg'}`}
            >
              {d !== 'all' && (
                <span
                  aria-hidden="true"
                  className={`size-1.5 shrink-0 rounded-full bg-[var(--tint)] transition-transform duration-200 ${active ? 'scale-125' : 'opacity-70 group-hover:scale-125 group-hover:opacity-100'}`}
                />
              )}
              {t.difficulty[d]}
            </button>
          )
        })}
      </div>
      <Dropdown<ThemeFilter>
        label={t.themeLabel}
        value={filter.theme}
        options={(['all', ...THEME_FILTERS] as const).map((value) => ({ value, label: t.themes[value] }))}
        onChange={(theme) => onFilter({ theme })}
      />
      <div className="flex flex-col gap-1.5 px-1">
        <div
          role="progressbar"
          aria-label={t.solvedShare}
          aria-valuemin={0}
          aria-valuemax={candidates.length}
          aria-valuenow={solved}
          className="h-1 overflow-hidden rounded-full bg-fg/[0.08]"
        >
          <div className="h-full rounded-full bg-fg-muted transition-[width] duration-500" style={{ width: `${share * 100}%` }} />
        </div>
        <p className="text-xs text-fg-subtle tabular-nums" data-testid="puzzle-stats">
          {t.stats(solved, tried.length, candidates.length)}
        </p>
      </div>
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
  const records = usePuzzleProgress((s) => s.records)
  const streak = useMemo(() => puzzleStreak(records), [records])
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

  // Solution progress: one segment per move of the solver (the opponent's moves are not counted).
  const totalSteps = Math.floor(puzzle.moves.length / 2)
  const doneSteps = done ? totalSteps : Math.min(totalSteps, Math.floor(ply / 2))
  const statusKey = `${phase}:${wrong ? state.mistakes : 0}:${status.text}`

  return (
    <div className="flex flex-col gap-4 px-4 pb-4 pt-2 max-lg:gap-3 max-lg:pb-3 max-lg:pt-1">
      {/* The task: no card, a soft glow in the goal's colour behind it. */}
      <div
        className="relative"
        style={{ '--goal': look.tint } as CSSProperties}
        data-testid="puzzle-goal-card"
        data-puzzle-id={puzzle.id}
      >
        <div key={puzzle.id} className="flex animate-fade-up items-center gap-3.5 max-lg:gap-2.5">
          <span className="relative grid size-12 shrink-0 place-items-center max-lg:size-10">
            {/* A round, blurred light behind the icon: it fades out on every side, so it has no edge. */}
            <span aria-hidden="true" className="absolute inset-1 rounded-full bg-[var(--goal)] opacity-30 blur-lg" />
            <span className="relative grid size-12 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--goal)_16%,transparent)] text-[var(--goal)] max-lg:size-10 max-lg:rounded-xl">
              <SmoothIcon icon={look.icon} className="size-6 max-lg:size-5" />
            </span>
          </span>
          <div className="min-w-0">
            <p className="text-xl font-bold leading-tight max-lg:text-lg" data-testid="puzzle-goal" data-goal={goal.kind}>
              {goal.kind === 'mate' ? t.goal.mate(goal.moves) : t.goal[goal.kind]}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-fg-muted tabular-nums max-lg:mt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-fg/[0.07] py-0.5 pe-2 ps-1.5">
                <span aria-hidden="true" className={`size-2.5 rounded-full ring-1 ${puzzle.solver === 'w' ? 'bg-white ring-black/30' : 'bg-black ring-white/40'}`} />
                {t.sideToMove(puzzle.solver === 'w')}
              </span>
              <span className="rounded-full bg-fg/[0.07] px-2 py-0.5">{t.rating(puzzle.rating)}</span>
            </p>
          </div>
          <StreakBadge streak={streak} />
        </div>

        <div
          className="mt-4 flex gap-1 max-lg:mt-3"
          role="progressbar"
          aria-label={t.steps(doneSteps, totalSteps)}
          aria-valuemin={0}
          aria-valuemax={totalSteps}
          aria-valuenow={doneSteps}
          data-testid="puzzle-steps"
        >
          {Array.from({ length: totalSteps }, (_, index) => {
            const filled = index < doneSteps
            const current = !done && index === doneSteps
            return (
              <span
                key={index}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                  filled
                    ? phase === 'revealed' ? 'bg-fg-subtle' : 'bg-[var(--goal)]'
                    : current
                      ? wrong ? 'bg-danger/70' : 'animate-pulse bg-fg/25'
                      : 'bg-fg/[0.08]'
                }`}
              />
            )
          })}
        </div>

        <p
          key={statusKey}
          className={`mt-3 flex min-h-5 items-center gap-1.5 text-sm font-semibold max-lg:mt-2 ${status.tone} ${wrong ? 'animate-shake' : done ? 'animate-pop' : 'animate-fade-in'}`}
          aria-live="polite"
          data-testid="puzzle-status"
          data-phase={phase}
        >
          {status.icon !== null ? (
            <SmoothIcon icon={status.icon} className="size-4 shrink-0" />
          ) : (
            phase === 'solving' && <span aria-hidden="true" className="size-2 shrink-0 animate-pulse rounded-full bg-[var(--goal)]" />
          )}
          {status.text}
        </p>
      </div>

      {/* Phones: one compact row right under the goal, so nothing needs scrolling. */}
      <PhoneActions session={session} done={done} canRetry={ply > 1} onNext={onNext} onRetry={onRetry} />

      <MoveNavigation session={session} />

      {done ? (
        <div className="flex animate-fade-up flex-col gap-2 max-lg:hidden">
          <button
            type="button"
            onClick={onNext}
            className="group flex h-12 items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-on-accent shadow-[0_10px_28px_-14px_var(--color-accent)] transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[0.98]"
            data-magnetic
          >
            {t.next}
            <SmoothIcon icon={ArrowRight} className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
          </button>
          <button type="button" onClick={onRetry} className={GHOST}>
            <SmoothIcon icon={RotateCcw} className="size-4" />
            {t.retry}
          </button>
          <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-xs text-fg-muted">
            <span dir="ltr">{openingName(puzzle.opening)}</span>
            <a href={lichessPuzzleUrl(puzzle.id)} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-semibold hover:text-fg">
              <SmoothIcon icon={ExternalLink} className="size-3.5" />
              {t.onLichess}
            </a>
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2 max-lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            <ActionTile icon={Lightbulb} tint="#fbbf24" label={t.hint} onClick={session.hint} disabled={phase !== 'solving'} />
            <ActionTile icon={Eye} tint="#38bdf8" label={t.solution} onClick={session.reveal} />
          </div>
          <div className="flex items-center justify-between">
            <button type="button" onClick={onRetry} disabled={ply <= 1} className={GHOST}>
              <SmoothIcon icon={RotateCcw} className="size-4" />
              {t.retry}
            </button>
            <button type="button" onClick={onNext} className={`${GHOST} group`}>
              {t.next}
              <SmoothIcon icon={ArrowRight} className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Phones and tablets (below lg): the puzzle's actions in one row under the goal. While solving: Hint
 * and Show solution as small chips, Retry as an icon, Next puzzle as text. Once done: Next puzzle as
 * the main button with Retry beside it, and the opening name with the Lichess link under it.
 */
function PhoneActions({ session, done, canRetry, onNext, onRetry }: { session: PuzzleSession; done: boolean; canRetry: boolean; onNext: () => void; onRetry: () => void }) {
  const { m } = useI18n()
  const t = m.puzzles
  const phase = useStore(session.state, (s) => s.phase)
  const puzzle = useStore(session.state, (s) => s.puzzle)
  const retry = (
    <button
      type="button"
      onClick={onRetry}
      disabled={!done && !canRetry}
      aria-label={t.retry}
      title={t.retry}
      className="grid size-11 shrink-0 place-items-center rounded-xl bg-fg/[0.06] text-fg-muted transition-[background-color,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
    >
      <SmoothIcon icon={RotateCcw} className="size-[18px]" />
    </button>
  )
  if (done) {
    return (
      <div className="flex animate-fade-up flex-col gap-2 lg:hidden" data-testid="puzzle-phone-actions">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNext}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent font-semibold text-on-accent shadow-[0_10px_28px_-14px_var(--color-accent)] transition-[background-color,transform] duration-150 active:scale-[0.98]"
          >
            {t.next}
            <SmoothIcon icon={ArrowRight} className="size-4 rtl:-scale-x-100" />
          </button>
          {retry}
        </div>
        <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-xs text-fg-muted">
          <span dir="ltr">{openingName(puzzle.opening)}</span>
          <a href={lichessPuzzleUrl(puzzle.id)} target="_blank" rel="noreferrer" className="flex min-h-9 items-center gap-1 font-semibold">
            <SmoothIcon icon={ExternalLink} className="size-3.5" />
            {t.onLichess}
          </a>
        </p>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-1.5 lg:hidden" data-testid="puzzle-phone-actions">
      <PhoneChip icon={Lightbulb} tint="#fbbf24" label={t.hint} name={t.hint} onClick={session.hint} disabled={phase !== 'solving'} />
      <PhoneChip icon={Eye} tint="#38bdf8" label={t.short.solution} name={t.solution} onClick={session.reveal} />
      {retry}
      <button type="button" onClick={onNext} aria-label={t.next} className="ms-auto flex h-11 shrink-0 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-fg-muted active:scale-95">
        {t.short.next}
        <SmoothIcon icon={ArrowRight} className="size-4 rtl:-scale-x-100" />
      </button>
    </div>
  )
}

/** `label` is shown; `name` is the full accessible name and contains it. */
function PhoneChip({ icon, tint, label, name, onClick, disabled = false }: { icon: LucideIcon; tint: string; label: string; name: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={name}
      style={{ '--tint': tint } as CSSProperties}
      className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-fg/[0.06] pe-3 ps-2.5 text-sm font-semibold transition-[background-color,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
    >
      <SmoothIcon icon={icon} className="size-4 text-[var(--tint)]" />
      {label}
    </button>
  )
}

/** A main helper action: an icon chip in its own colour that lifts on hover. */
function ActionTile({ icon, tint, label, onClick, disabled = false }: { icon: LucideIcon; tint: string; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{ '--tint': tint } as CSSProperties}
      className="group flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-xl bg-fg/[0.06] px-2 py-2.5 text-center text-sm font-semibold ring-1 ring-inset ring-fg/[0.06] transition-[background-color,transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-fg/[0.1] hover:ring-[color-mix(in_srgb,var(--tint)_35%,transparent)] active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--tint)_15%,transparent)] text-[var(--tint)] transition-transform duration-200 group-hover:scale-110">
        <SmoothIcon icon={icon} className="size-4" />
      </span>
      <span className="leading-tight">{label}</span>
    </button>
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
      <div role="group" aria-label={m.controls.moveNavigation} dir="ltr" className="flex items-center gap-0.5 rounded-xl bg-fg/[0.05] p-1">
        <NavButton label={m.controls.first} icon={ChevronFirst} onClick={board.goToStart} disabled={cursor === 0} />
        <NavButton label={m.controls.previous} icon={ChevronLeft} onClick={board.goToPrevious} disabled={cursor === 0} />
        <span key={cursor} className={`min-w-0 flex-1 animate-fade-in truncate text-center text-sm font-semibold tabular-nums ${shown === undefined ? 'text-fg-muted' : 'font-mono'}`} data-testid="puzzle-move">
          {shown === undefined ? m.puzzles.start : `${shown.moveNumber}${shown.color === 'w' ? '.' : '...'} ${shown.san}`}
        </span>
        <NavButton label={m.controls.next} icon={ChevronRight} onClick={board.goToNext} disabled={isLive} />
        <NavButton label={m.controls.last} icon={ChevronLast} onClick={board.goToLive} disabled={isLive} />
      </div>
      {!isLive && <p className="animate-fade-in px-1 text-xs text-fg-muted">{m.puzzles.earlier}</p>}
    </div>
  )
}

function NavButton({ label, icon, onClick, disabled }: { label: string; icon: LucideIcon; onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-9 shrink-0 place-items-center rounded-lg text-fg-muted transition-[color,background-color,transform] duration-150 hover:bg-fg/[0.09] hover:text-fg active:scale-90 max-lg:size-11 disabled:pointer-events-none disabled:opacity-30"
    >
      <SmoothIcon icon={icon} className="size-4" />
    </button>
  )
}
