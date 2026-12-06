import { useMemo } from 'react'
import { Chessboard } from 'react-chessboard'
import { useActiveBoardTheme, useActivePieceTheme } from '@/hooks/useActiveThemes'
import { createPieceRenderer } from '@/components/board/pieceRenderer'

interface BoardPreviewProps {
  fen: string
  /** Accessible description of the position. */
  label: string
  id: string
}

/** Static, non-interactive board for previews (uses the active board and piece themes). */
export function BoardPreview({ fen, label, id }: BoardPreviewProps) {
  const pieceTheme = useActivePieceTheme()
  const boardTheme = useActiveBoardTheme()
  const pieces = useMemo(() => createPieceRenderer(pieceTheme), [pieceTheme])
  return (
    <div role="img" aria-label={label} className="pointer-events-none aspect-square w-full select-none">
      <Chessboard
        options={{
          id,
          position: fen,
          pieces,
          allowDragging: false,
          allowDrawingArrows: false,
          showNotation: false,
          showAnimations: false,
          lightSquareStyle: { backgroundColor: boardTheme.light },
          darkSquareStyle: { backgroundColor: boardTheme.dark },
          boardStyle: { borderRadius: '3px', overflow: 'hidden' },
        }}
      />
    </div>
  )
}
