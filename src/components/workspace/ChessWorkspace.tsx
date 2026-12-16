import { useMemo, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { EvalBar, EVAL_BAR_WIDTH } from '@/components/analysis/EvalBar'
import type { EvalBarState } from '@/components/analysis/EvalBar'
import { EvalBarPlaceholder } from '@/components/analysis/EvalBarPlaceholder'
import { evalBarStateOf } from '@/components/analysis/evalBarState'
import { CapturedPieces } from '@/components/board/CapturedPieces'
import { ChessBoard } from '@/components/board/ChessBoard'
import { useActivePieceTheme } from '@/hooks/useActiveThemes'
import { useBoardSize } from '@/hooks/useBoardSize'
import { BELOW_LG_QUERY, PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import { useSwipeNavigation } from '@/hooks/useSwipeNavigation'
import { useMoveSounds } from '@/hooks/useMoveSounds'
import type { SoundResolver } from '@/hooks/useMoveSounds'
import { useI18n } from '@/i18n'
import { chessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'
import type { EngineStore } from '@/stores/engine.store'
import { PlayerBar } from './PlayerBar'

const PLAYER_BAR_HEIGHT = 40
const GAP = 8
/** Largest useful stage width on wide screens: the board size the height allows, plus the eval bar. */
/** Height the two player bars take with their gaps. */
const BARS_SPACE = 2 * (PLAYER_BAR_HEIGHT + GAP)
/** Widest the board stage gets on wide screens: the height-limited board plus the evaluation bar space. */
// Container query units measure the content box, so the page padding is already left out.
const stageMax = (evalSpace: number, barsSpace: number): string => `calc(100cqh - ${barsSpace}px + ${evalSpace}px)`

interface ChessWorkspaceProps {
  /** Right panel content (header, status, moves, controls). */
  panel: ReactNode
  /** Defaults to the app-wide chess store. */
  store?: StoreApi<ChessStore>
  /** Optional engine store: drives the evaluation bar. Without it the bar stays inactive. */
  engine?: StoreApi<EngineStore>
  /** false: read-only board (navigation and arrows only). Default true. */
  boardInteractive?: boolean
  /** Optional layer drawn over the board (e.g. move classification badges). Must not take pointer events. */
  boardOverlay?: ReactNode
  /**
   * Custom player strip (names, ratings). Default: the neutral White / Black strip. `captures` is
   * the row of pieces that side has taken, ready to place under the name.
   */
  renderPlayerBar?: (color: 'w' | 'b', captures: ReactNode) => ReactNode
  /** Forces the evaluation bar state (stored review evaluations). null/undefined = live engine. */
  evalBarState?: EvalBarState | null
  /** Replaces the default right-panel width classes. */
  panelClassName?: string
  /**
   * Touch controls shown directly below the board on narrow screens (below lg) only, e.g. move
   * navigation; pinned to the top while the panel below scrolls. Rendered only below lg, so the
   * panel should drop its own copy of them there and nothing is duplicated.
   */
  mobileControls?: ReactNode
  /**
   * Below lg: horizontal touch swipes anywhere in the workspace except on the board step through
   * the moves (left = next, right = previous). Default false.
   */
  swipeNavigation?: boolean
  /**
   * Wide screens (lg+): keeps the board itself in the middle of the page by putting an empty column
   * on its other side, as wide as the panel (less or more the evaluation bar, which sits on the
   * board's left in every language). The column gives way first when the page is too narrow for
   * both, so the board never gets smaller for it. Assumes the default panel widths (lg:w-80 xl:w-96).
   * Default false.
   */
  centerBoard?: boolean
  /** false: no evaluation bar at all (pages that never use the engine). Default true. */
  evalBar?: boolean
  /**
   * Replaces the board's automatic sound for one change of position (see useMoveSounds): return a sound,
   * null for silence, or undefined to keep the automatic one. Puzzles use it for their correct-move sound.
   */
  soundFor?: SoundResolver
  /**
   * false: no player bars above and below the board, so on wide screens the board takes their
   * height too (pages where the side to move is shown elsewhere). Default true.
   */
  playerBars?: boolean
}

/**
 * Reusable board workspace: board stage (player bars, evaluation bar, board)
 * plus a right panel. Lives inside AppLayout, so the app sidebar is the third zone.
 *
 * Wide screens (lg+): board and panel side by side, board sized to fit the
 * viewport height without page scrolling. Narrow screens: stacked, board
 * sized to the available width.
 */
export function ChessWorkspace({
  panel,
  store = chessStore,
  engine,
  boardInteractive = true,
  boardOverlay,
  renderPlayerBar,
  evalBarState,
  panelClassName = 'lg:w-80 xl:w-96',
  mobileControls,
  swipeNavigation = false,
  centerBoard = false,
  evalBar = true,
  playerBars = true,
  soundFor,
}: ChessWorkspaceProps) {
  const pieceTheme = useActivePieceTheme()
  useMoveSounds(store, soundFor)
  const { m, dir } = useI18n()
  const stageRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const belowLg = useMediaQuery(BELOW_LG_QUERY)
  const swipe = useMemo(() => ({ onPrevious: () => store.getState().goToPrevious(), onNext: () => store.getState().goToNext() }), [store])
  useSwipeNavigation(rootRef, swipe, swipeNavigation && belowLg)
  // Phones: the board gets nearly the full width. Tighter gaps, and the inactive evaluation bar
  // placeholder (no engine, no stored evaluations) is dropped instead of taking 26px.
  const phone = useMediaQuery(PHONE_QUERY)
  const gap = phone ? 4 : GAP
  const hasEval = engine !== undefined || (evalBarState !== undefined && evalBarState !== null)
  const showEvalBar = evalBar && (hasEval || !phone)
  const evalSpace = showEvalBar ? EVAL_BAR_WIDTH + gap : 0
  const boardSize = useBoardSize(stageRef, {
    reservedWidth: evalSpace,
    reservedHeight: playerBars ? BARS_SPACE : 0,
  })
  const { orientation, turn, isGameOver, captured, materialBalance } = useStore(
    store,
    useShallow((state) => ({
      orientation: state.orientation,
      turn: state.snapshot.turn,
      isGameOver: state.snapshot.status.isGameOver,
      captured: state.snapshot.captured,
      materialBalance: state.snapshot.materialBalance,
    })),
  )
  const topColor = orientation === 'w' ? 'b' : 'w'

  const playerBar = (color: 'w' | 'b') =>
    renderPlayerBar !== undefined ? (
      renderPlayerBar(
        color,
        <CapturedPieces
          pieces={color === 'w' ? captured.byWhite : captured.byBlack}
          capturedColor={color === 'w' ? 'b' : 'w'}
          advantage={color === 'w' ? materialBalance : -materialBalance}
          theme={pieceTheme}
        />,
      )
    ) : (
    <PlayerBar
      color={color}
      turn={turn}
      isGameOver={isGameOver}
      captured={captured}
      materialBalance={materialBalance}
      theme={pieceTheme}
    />
    )

  return (
    <div
      ref={rootRef}
      className={`flex min-h-full flex-col gap-3 px-1 py-2 sm:gap-4 sm:p-4 lg:h-full lg:min-h-0 lg:flex-row lg:justify-center lg:gap-5 lg:p-5 lg:[container-type:size] ${
        swipeNavigation ? 'max-lg:[touch-action:pan-y_pinch-zoom]' : ''
      } ${centerBoard ? 'lg:[--panel-w:20rem] xl:[--panel-w:24rem]' : ''}`}
      style={
        {
          '--stage-max': stageMax(evalSpace, playerBars ? BARS_SPACE : 0),
          // The evaluation bar is on the board's left: the balance column (on the right in Arabic)
          // makes up for it so the board, not the board and bar together, is centred.
          '--balance-max': `calc(var(--panel-w) ${dir === 'rtl' ? '+' : '-'} ${evalSpace}px)`,
        } as CSSProperties
      }
    >
      {centerBoard && (
        <div
          aria-hidden="true"
          className="hidden shrink-0 lg:block"
          // What is left once the board stage (at its largest), the panel and the two gaps
          // are placed, up to --balance-max: then the board sits exactly in the middle.
          style={{ width: 'clamp(0px, calc(100cqw - var(--stage-max) - var(--panel-w) - 40px), var(--balance-max))' }}
          data-testid="board-balance"
        />
      )}
      {/* Wide screens: the stage is never wider than the height-limited board, so the panel sits
          right next to the board and the pair is centred (the cap depends only on the height,
          so there is no measure/resize feedback loop). */}
      <section
        ref={stageRef}
        aria-label={m.board.region}
        className="flex min-w-0 justify-center lg:min-h-0 lg:max-w-[var(--stage-max)] lg:flex-1 lg:items-center"
      >
        {/* The board stage stays left-to-right in every language (files a→h, eval bar on the left). */}
        <div className="flex flex-col" dir="ltr" style={{ gap, width: boardSize + evalSpace }}>
          {playerBars && <div style={{ paddingLeft: evalSpace }}>{playerBar(topColor)}</div>}
          <div className="flex" style={{ gap }}>
            {!showEvalBar ? null : evalBarState !== undefined && evalBarState !== null ? (
              <EvalBar height={boardSize} orientation={orientation} state={evalBarState} />
            ) : engine === undefined ? (
              <EvalBarPlaceholder height={boardSize} />
            ) : (
              <EngineEvalBar engine={engine} height={boardSize} orientation={orientation} />
            )}
            <div className="relative rounded-[3px] shadow-lg ring-1 ring-black/50" style={{ width: boardSize, height: boardSize }} data-swipe-ignore>
              <ChessBoard store={store} interactive={boardInteractive} />
              {boardOverlay}
            </div>
          </div>
          {playerBars && <div style={{ paddingLeft: evalSpace }}>{playerBar(orientation)}</div>}
        </div>
      </section>

      {/* Below lg: the move controls sit right under the board and stay pinned to the top of the
          scroll area while the explanations below are read (sticky inside the workspace column). */}
      {mobileControls !== undefined && belowLg && (
        <div className="sticky top-0 z-20 -mx-1 -mt-2 flex justify-center bg-app/90 px-1 py-1.5 backdrop-blur-md sm:-mx-4 sm:px-4 lg:hidden" data-testid="mobile-controls">
          <div dir="ltr" style={{ width: boardSize + evalSpace, paddingLeft: evalSpace }}>
            {mobileControls}
          </div>
        </div>
      )}

      <aside
        aria-label={m.board.panel}
        className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-sm lg:shrink-0 ${panelClassName}`}
      >
        {panel}
      </aside>
    </div>
  )
}

function EngineEvalBar({
  engine,
  height,
  orientation,
}: {
  engine: StoreApi<EngineStore>
  height: number
  orientation: 'w' | 'b'
}) {
  const state = useStore(
    engine,
    useShallow((s) => ({ status: s.status, analysis: s.analysis, terminal: s.terminal })),
  )
  const barState = evalBarStateOf(state)
  return <EvalBar height={height} orientation={orientation} state={barState} />
}
