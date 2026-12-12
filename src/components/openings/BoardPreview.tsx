import { useMemo } from 'react'
import { Chessboard } from 'react-chessboard'
import { useActiveBoardTheme, useActivePieceTheme } from '@/hooks/useActiveThemes'
import { createPieceRenderer } from '@/components/board/pieceRenderer'
import type { Color } from '@/chess'
import { NOTATION_STYLE } from './notation.style'

interface BoardPreviewProps {
  fen: string
  /** Accessible description of the position. */
  label: string
  id: string
  /** Board orientation (default White at the bottom). */
  orientation?: Color
  /** Show file and rank coordinates. Default false. */
  showNotation?: boolean
}

/**
 * Static, non-interactive board for previews (uses the active board and piece themes).
 * Always laid out left-to-right: files a→h and ranks stay where they are in every language.
 */
export function BoardPreview({ fen, label, id, orientation = 'w', showNotation = false }: BoardPreviewProps) {
  const pieceTheme = useActivePieceTheme()
  const boardTheme = useActiveBoardTheme()
  const pieces = useMemo(() => createPieceRenderer(pieceTheme), [pieceTheme])
  return (
    <div role="img" aria-label={label} dir="ltr" className="pointer-events-none aspect-square w-full select-none">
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
          showAnimations: false,
          lightSquareStyle: { backgroundColor: boardTheme.light },
          darkSquareStyle: { backgroundColor: boardTheme.dark },
          boardStyle: { borderRadius: '3px', overflow: 'hidden' },
        }}
      />
    </div>
  )
}
