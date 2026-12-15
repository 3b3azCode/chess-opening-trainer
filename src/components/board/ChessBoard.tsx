import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import { Chessboard } from 'react-chessboard'
import type { ChessboardOptions } from 'react-chessboard'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { checkLines, checkmateMarks, isSquare } from '@/chess'
import type { CheckMarks, CheckmateMarks, Square } from '@/chess'
import { useActiveBoardTheme, useActivePieceTheme } from '@/hooks/useActiveThemes'
import { useAnnotationStyle } from '@/stores/annotation-style.store'
import { useBoardPrefs } from '@/stores/board-prefs.store'
import { chessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'
import type { AnnotationColor } from '@/types/annotation.types'
import {
  annotationColorFor,
  buildSquareStyles,
  toBoardOrientation,
} from './board.mapping'
import { buildAnnotationLayers } from './annotation.shapes'
import { BoardAnnotations } from './BoardAnnotations'
import { EASE_OUT, MATE_BEATS, lineTiming } from './mate.timing'
import { MateSequence } from './MateSequence'
import { createPieceRenderer } from './pieceRenderer'
import { PromotionDialog } from './PromotionDialog'

interface ChessBoardProps {
  /** Defaults to the app-wide chess store. Tests pass their own. */
  store?: StoreApi<ChessStore>
  id?: string
  /**
   * false: pieces cannot be moved or selected (read-only views such as the opening
   * explorer). Right-drag arrows still work. Default true.
   */
  interactive?: boolean
}

interface DrawingState {
  readonly from: Square
  readonly over: Square
  readonly color: AnnotationColor
}

/**
 * Interactive board. It only renders store state and forwards user intent;
 * ChessService (behind the store) decides legality. Rejected drops snap back.
 *
 * Annotations are owned by the store: react-chessboard's internal arrow drawing is
 * disabled and right-drag is handled here. Arrows and the user's circles are drawn by
 * BoardAnnotations (one layer per owner, Lichess-style shapes); app square marks stay
 * square fills. Drawing the same shape again removes it, another color replaces it.
 */
export function ChessBoard({ store = chessStore, id = 'chess-board', interactive = true }: ChessBoardProps) {
  const pieceTheme = useActivePieceTheme()
  const boardTheme = useActiveBoardTheme()
  const coordinates = useBoardPrefs((prefs) => prefs.coordinates)
  const showLegalMoves = useBoardPrefs((prefs) => prefs.legalMoves)
  const { snapshot, selectedSquare, legalTargets, pendingPromotion, orientation, annotations, checkSquare } =
    useStore(
      store,
      useShallow((state) => ({
        snapshot: state.snapshot,
        selectedSquare: state.selectedSquare,
        legalTargets: state.legalTargets,
        pendingPromotion: state.pendingPromotion,
        orientation: state.orientation,
        annotations: state.annotations,
        checkSquare: state.checkSquare,
      })),
    )
  const [drawing, setDrawingState] = useState<DrawingState | null>(null)
  // Mirror of `drawing` for event handlers: a quick right-click can deliver mouseup
  // before React re-renders with the new state.
  const drawingRef = useRef<DrawingState | null>(null)
  const setDrawing = (next: DrawingState | null): void => {
    drawingRef.current = next
    setDrawingState(next)
  }

  // Releasing the right button outside the board cancels the arrow being drawn.
  useEffect(() => {
    if (drawing === null) return
    const cancel = (): void => {
      drawingRef.current = null
      setDrawingState(null)
    }
    window.addEventListener('mouseup', cancel)
    return () => window.removeEventListener('mouseup', cancel)
  }, [drawing])

  const pieces = useMemo(() => createPieceRenderer(pieceTheme), [pieceTheme])

  const lastMove = snapshot.lastMove
  const mate = useMemo(() => (snapshot.status.status === 'checkmate' ? checkmateMarks(snapshot.fen) : null), [snapshot])
  const check = useMemo(() => (snapshot.status.isCheck ? checkLines(snapshot.fen) : null), [snapshot])
  const squareStyles = useMemo(
    () =>
      withAttackStyles(buildSquareStyles(
        {
          selectedSquare,
          lastMove: lastMove === null ? null : { from: lastMove.from, to: lastMove.to },
          // On checkmate the red king and its square replace the check glow.
          checkSquare: mate === null ? checkSquare : null,
          legalTargets: showLegalMoves ? legalTargets : [],
          annotations,
        },
        boardTheme,
      ), check, mate),
    [selectedSquare, lastMove, checkSquare, legalTargets, showLegalMoves, annotations, boardTheme, check, mate],
  )

  const annotationStyle = useAnnotationStyle()
  const annotationLayers = useMemo(
    () =>
      buildAnnotationLayers(
        annotations,
        orientation,
        annotationStyle,
        drawing === null ? null : { from: drawing.from, to: drawing.over, color: drawing.color },
      ),
    [annotations, orientation, annotationStyle, drawing],
  )

  const options: ChessboardOptions = {
    id,
    position: snapshot.fen,
    boardOrientation: toBoardOrientation(orientation),
    pieces,
    squareStyles,
    arrows: [],
    allowDrawingArrows: false,
    showNotation: coordinates,
    showAnimations: true,
    animationDurationInMs: 180,
    allowDragOffBoard: false,
    allowDragging: interactive,
    lightSquareStyle: { backgroundColor: boardTheme.light },
    darkSquareStyle: { backgroundColor: boardTheme.dark },
    lightSquareNotationStyle: { color: boardTheme.dark, fontWeight: 600 },
    darkSquareNotationStyle: { color: boardTheme.light, fontWeight: 600 },
    dropSquareStyle: { boxShadow: 'inset 0 0 0 4px rgba(255, 255, 255, 0.65)' },
    boardStyle: { borderRadius: '3px', overflow: 'hidden' },

    canDragPiece: ({ piece }) => {
      const state = store.getState()
      return (
        interactive &&
        state.snapshot.isLive &&
        !state.snapshot.status.isGameOver &&
        state.pendingPromotion === null &&
        piece.pieceType.charAt(0) === state.snapshot.turn
      )
    },
    onPieceDrag: ({ square }) => {
      if (square === null || !isSquare(square)) return
      const state = store.getState()
      if (state.selectedSquare !== square) state.selectSquare(square)
    },
    onPieceDrop: ({ sourceSquare, targetSquare }) => {
      // Read fresh state: react-chessboard may hold an older handler during a drag.
      if (targetSquare === null || targetSquare === sourceSquare) return false
      if (!isSquare(sourceSquare) || !isSquare(targetSquare)) return false
      return store.getState().tryMove(sourceSquare, targetSquare) === 'moved'
    },
    onSquareClick: ({ square }) => {
      if (interactive && isSquare(square)) store.getState().selectSquare(square)
    },
    onSquareMouseDown: ({ square }, event) => {
      if (!isSquare(square)) return
      if (event.button === 2) {
        setDrawing({ from: square, over: square, color: annotationColorFor(event) })
      } else if (event.button === 0) {
        const state = store.getState()
        if (state.annotations.some((annotation) => annotation.owner === 'user')) {
          state.clearAnnotations('user')
        }
      }
    },
    onMouseOverSquare: ({ square }) => {
      if (!isSquare(square)) return
      const current = drawingRef.current
      if (current !== null && current.over !== square) setDrawing({ ...current, over: square })
    },
    onSquareMouseUp: ({ square }, event) => {
      const current = drawingRef.current
      if (event.button !== 2 || current === null || !isSquare(square)) return
      const color = annotationColorFor(event)
      const state = store.getState()
      if (square === current.from) state.toggleUserSquare(square, color)
      else state.toggleUserArrow(current.from, square, color)
      setDrawing(null)
    },
  }

  // Always left-to-right: in an RTL page the square grid would mirror while the arrows do not.
  return (
    <div
      dir="ltr"
      className="relative aspect-square w-full select-none"
      data-testid="chess-board"
      data-board-id={id}
      data-interactive={interactive}
      onContextMenu={(event: MouseEvent) => event.preventDefault()}
    >
      <Chessboard options={options} />
      <BoardAnnotations layers={annotationLayers} style={annotationStyle} />
      {mate !== null && <MateSequence key={snapshot.fen} mate={mate} orientation={orientation} boardId={id} />}
      {pendingPromotion !== null && (
        <PromotionDialog
          key={`${pendingPromotion.from}-${pendingPromotion.to}`}
          to={pendingPromotion.to}
          color={pendingPromotion.color}
          orientation={orientation}
          theme={pieceTheme}
          onSelect={(piece) => store.getState().confirmPromotion(piece)}
          onCancel={() => store.getState().cancelPromotion()}
        />
      )}
    </div>
  )
}

const RED = '255 50 96'
const EMERALD = '16 185 129'

/**
 * A soft light filling a square, strongest in the middle and fainter toward the corners, so it never
 * reads as a border.
 * Drawn as one more background layer, under the pieces; its strength is the registered custom
 * property --mate-glow (0..1), which the animations move.
 */
function glow(rgb: string, strength: number): string {
  const at = (k: number) => `rgb(${rgb} / calc(var(--mate-glow) * ${(strength * k).toFixed(2)}))`
  return `radial-gradient(circle, ${at(1)} 0%, ${at(0.7)} 45%, ${at(0.3)} 100%)`
}

function withGlow(style: CSSProperties | undefined, layer: string, animation: string): CSSProperties {
  const existing = style?.backgroundImage
  return { ...style, backgroundImage: existing === undefined ? layer : `${layer}, ${String(existing)}`, animation }
}

/**
 * The line of a check, on the squares: a soft red runs from the checking piece to the king, one
 * square at a time. On a plain check it shows for about two seconds and goes (the king keeps the
 * board's usual check glow); on checkmate it stays, the king's square stronger, and the winner's
 * square lights emerald. The rest of the checkmate is in MateSequence.
 */
function withAttackStyles(styles: Record<string, CSSProperties>, check: CheckMarks | null, mate: CheckmateMarks | null): Record<string, CSSProperties> {
  if (check === null) return styles
  const line = lineTiming(check.checks)
  const next = { ...styles }
  const run = (delay: number, duration: number) =>
    mate === null ? `check-glow-flash 2000ms ease-in-out ${delay}ms both` : `mate-glow-in ${duration}ms ${EASE_OUT} ${delay}ms both`
  for (const { square, delay } of line.squares) {
    next[square] = withGlow(next[square], glow(RED, 0.5), run(delay, 420))
  }
  next[check.king] = withGlow(next[check.king], glow(RED, mate === null ? 0.55 : 0.75), run(line.hit, 520))
  if (mate !== null) {
    next[mate.winnerKing] = withGlow(next[mate.winnerKing], glow(EMERALD, 0.55), `mate-glow-in 700ms ${EASE_OUT} ${MATE_BEATS.winnerLight}ms both`)
  }
  return next
}
