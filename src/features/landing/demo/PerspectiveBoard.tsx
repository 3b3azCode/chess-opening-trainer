/**
 * A board seen from White's chair: the squares lie on a tilted plane and the active theme's
 * pieces stand on it as billboards (pure CSS 3D, no WebGL). Decorative, so hidden from
 * assistive technology; always left-to-right like every board.
 */
import type { Square } from 'chess.js'
import { useActiveBoardTheme, useActivePieceTheme } from '@/hooks/useActiveThemes'
import { pieceAssetUrl } from '@/themes'
import type { DemoPiece } from './demo-line'
import { squareXY } from './demo-line'

const SQUARES = Array.from({ length: 64 }, (_, i) => [i % 8, Math.floor(i / 8)] as const)

interface PerspectiveBoardProps {
  readonly pieces: readonly DemoPiece[]
  readonly lastMove: { readonly from: Square; readonly to: Square } | null
}

export function PerspectiveBoard({ pieces, lastMove }: PerspectiveBoardProps) {
  const board = useActiveBoardTheme()
  const pieceTheme = useActivePieceTheme()
  return (
    <div className="persp-scene" dir="ltr" aria-hidden="true">
      <div className="persp-plane">
        <svg viewBox="0 0 8 8" className="absolute inset-0 size-full" shapeRendering="crispEdges">
          {SQUARES.map(([x, y]) => (
            <rect key={`${x}${y}`} x={x} y={y} width={1} height={1} fill={(x + y) % 2 === 0 ? board.light : board.dark} />
          ))}
          {lastMove !== null &&
            [lastMove.from, lastMove.to].map((square) => {
              const [x, y] = squareXY(square)
              return <rect key={square} className="demo-highlight" x={x} y={y} width={1} height={1} fill={board.lastMove} />
            })}
        </svg>
        <div className="persp-light" />
        {pieces.map((piece) => {
          const [x, y] = squareXY(piece.square)
          return (
            <div key={piece.id} className="persp-piece" style={{ transform: `translate3d(${x * 100}%, ${y * 100}%, 0)` }}>
              <span className="persp-shadow" />
              <img src={pieceAssetUrl(pieceTheme, piece.code)} alt="" draggable={false} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
