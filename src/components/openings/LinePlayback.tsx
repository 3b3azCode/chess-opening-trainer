import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Chessboard } from 'react-chessboard'
import type { Color } from '@/chess'
import { createPieceRenderer } from '@/components/board/pieceRenderer'
import { NOTATION_STYLE } from './notation.style'
import { useActiveBoardTheme, useActivePieceTheme } from '@/hooks/useActiveThemes'
import type { LinePly } from '@/openings/opening.types'

interface LinePlaybackProps {
  id: string
  /** Position before the first ply. */
  startFen: string
  plies: readonly LinePly[]
  orientation: Color
  /** Accessible description of what the board shows. */
  label: string
  /** Milliseconds per move. */
  stepMs?: number
  /** Show file and rank coordinates. Default false. */
  showNotation?: boolean
  /** Hide the caption (current move and progress dots). Default false. */
  hideCaption?: boolean
}

const PAUSE_AT_END_MS = 2600

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Non-interactive board that plays a repertoire line move by move, pauses on the final position,
 * then starts over. The moves come from the validated repertoire (never invented). With reduced
 * motion it shows the final position only. It pauses while the tab is hidden.
 */
export function LinePlayback({ id, startFen, plies, orientation, label, stepMs = 1100, showNotation = false, hideCaption = false }: LinePlaybackProps) {
  const pieceTheme = useActivePieceTheme()
  const boardTheme = useActiveBoardTheme()
  const pieces = useMemo(() => createPieceRenderer(pieceTheme), [pieceTheme])
  const still = useMemo(reducedMotion, [])
  const [step, setStep] = useState(still ? plies.length : 0)
  /** Bumped while the tab is hidden so the timer re-arms without advancing. */
  const [idleTick, setIdleTick] = useState(0)
  const lineKey = plies.map((ply) => ply.uci).join(' ')

  // A new line restarts from the beginning.
  const [shownKey, setShownKey] = useState(lineKey)
  if (shownKey !== lineKey) {
    setShownKey(lineKey)
    setStep(still ? plies.length : 0)
  }

  useEffect(() => {
    if (still || plies.length === 0) return
    const delay = step >= plies.length ? PAUSE_AT_END_MS : step === 0 ? 700 : stepMs
    const timer = window.setTimeout(() => {
      if (document.hidden) {
        setIdleTick((tick) => tick + 1)
        return
      }
      setStep((current) => (current >= plies.length ? 0 : current + 1))
    }, delay)
    return () => window.clearTimeout(timer)
  }, [step, idleTick, plies.length, still, stepMs, lineKey])

  const current = step > 0 ? plies[step - 1] : undefined
  const fen = current?.fenAfter ?? startFen
  const squareStyles: Record<string, CSSProperties> = {}
  if (current !== undefined) {
    squareStyles[current.uci.slice(0, 2)] = { backgroundColor: boardTheme.lastMove }
    squareStyles[current.uci.slice(2, 4)] = { backgroundColor: boardTheme.lastMove }
  }

  return (
    // Left-to-right in every language: the board, the move label and the progress dots.
    <figure className="flex flex-col gap-2" dir="ltr">
      <div role="img" aria-label={label} className="pointer-events-none aspect-square w-full select-none overflow-hidden rounded-md shadow-lg ring-1 ring-line">
        <Chessboard
          options={{
            id,
            position: fen,
            pieces,
            boardOrientation: orientation === 'w' ? 'white' : 'black',
            allowDragging: false,
            allowDrawingArrows: false,
            showNotation,
            alphaNotationStyle: NOTATION_STYLE,
            numericNotationStyle: NOTATION_STYLE,
            lightSquareNotationStyle: { color: boardTheme.dark },
            darkSquareNotationStyle: { color: boardTheme.light },
            showAnimations: !still,
            animationDurationInMs: 320,
            squareStyles,
            lightSquareStyle: { backgroundColor: boardTheme.light },
            darkSquareStyle: { backgroundColor: boardTheme.dark },
          }}
        />
      </div>
      <figcaption className={`${hideCaption ? 'hidden' : 'flex'} items-center justify-between gap-2 text-xs text-fg-muted`} aria-hidden="true">
        <span dir="ltr" className="shrink-0 font-semibold tabular-nums text-fg">
          {current?.label ?? ' '}
        </span>
        <span className="flex min-w-0 shrink gap-0.5 overflow-hidden" dir="ltr">
          {plies.map((ply, index) => (
            <span
              key={`${ply.uci}-${index}`}
              className={`h-1 rounded-full transition-colors duration-300 ${plies.length > 14 ? 'w-1' : 'w-2'} ${index < step ? 'bg-secondary' : 'bg-line'}`}
            />
          ))}
        </span>
      </figcaption>
    </figure>
  )
}
