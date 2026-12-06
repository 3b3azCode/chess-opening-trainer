import type { PieceRenderObject } from 'react-chessboard'
import { PIECE_CODES } from '@/themes'
import type { PieceTheme } from '@/themes'
import { PieceImage } from './PieceImage'

/** react-chessboard `pieces` option built from the active piece theme. */
export function createPieceRenderer(theme: PieceTheme): PieceRenderObject {
  const renderer: PieceRenderObject = {}
  for (const code of PIECE_CODES) {
    renderer[code] = () => <PieceImage code={code} theme={theme} />
  }
  return renderer
}
