/**
 * Lightweight board for landing-page demonstrations: plain SVG squares, themed piece images that
 * slide between squares, optional square highlights and arrows. Not interactive and no engine.
 * Always left-to-right: files and ranks never mirror in Arabic.
 */
import type { Square } from 'chess.js'
import { useActiveBoardTheme, useActivePieceTheme } from '@/hooks/useActiveThemes'
import { PieceImage } from '@/components/board/PieceImage'
import type { DemoPiece } from './demo-line'
import { squareXY } from './demo-line'

export type DemoTone = 'move' | 'good' | 'bad' | 'warn' | 'focus' | 'hint'

export interface DemoHighlight {
  readonly square: Square
  readonly tone: DemoTone
}

export interface DemoArrow {
  readonly from: Square
  readonly to: Square
  readonly tone: DemoTone
}

const TONE: Readonly<Record<DemoTone, string>> = {
  move: 'rgb(255 214 74 / 0.42)',
  good: 'rgb(76 208 138 / 0.55)',
  bad: 'rgb(240 112 106 / 0.6)',
  warn: 'rgb(240 176 74 / 0.6)',
  focus: 'rgb(99 162 255 / 0.5)',
  hint: 'rgb(76 208 138 / 0.85)',
}

const SQUARES = Array.from({ length: 64 }, (_, i) => [i % 8, Math.floor(i / 8)] as const)

function Arrow({ arrow }: { arrow: DemoArrow }) {
  const [x1, y1] = squareXY(arrow.from)
  const [x2, y2] = squareXY(arrow.to)
  const ax = x1 + 0.5
  const ay = y1 + 0.5
  const bx = x2 + 0.5
  const by = y2 + 0.5
  const length = Math.hypot(bx - ax, by - ay)
  const ux = (bx - ax) / length
  const uy = (by - ay) / length
  // Shaft stops where the head begins; the head is a triangle pointing at the target centre.
  const head = 0.42
  const sx = bx - ux * head
  const sy = by - uy * head
  const px = -uy * 0.26
  const py = ux * 0.26
  const color = TONE[arrow.tone]
  return (
    <g className="demo-arrow">
      <line x1={ax + ux * 0.18} y1={ay + uy * 0.18} x2={sx} y2={sy} stroke={color} strokeWidth={0.2} strokeLinecap="round" />
      <polygon points={`${bx},${by} ${sx + px},${sy + py} ${sx - px},${sy - py}`} fill={color} />
    </g>
  )
}

interface DemoBoardProps {
  readonly pieces: readonly DemoPiece[]
  readonly label: string
  readonly highlights?: readonly DemoHighlight[]
  readonly arrows?: readonly DemoArrow[]
  readonly coordinates?: boolean
  readonly className?: string
}

export function DemoBoard({ pieces, label, highlights = [], arrows = [], coordinates = false, className = '' }: DemoBoardProps) {
  const board = useActiveBoardTheme()
  const pieceTheme = useActivePieceTheme()
  return (
    <div role="img" aria-label={label} dir="ltr" className={`relative aspect-square select-none ${className}`}>
      <svg viewBox="0 0 8 8" className="absolute inset-0 size-full" aria-hidden="true" shapeRendering="crispEdges">
        {SQUARES.map(([x, y]) => (
          <rect key={`${x}${y}`} x={x} y={y} width={1} height={1} fill={(x + y) % 2 === 0 ? board.light : board.dark} />
        ))}
        {highlights.map((h) => {
          const [x, y] = squareXY(h.square)
          return <rect key={`h-${h.square}-${h.tone}`} className="demo-highlight" x={x} y={y} width={1} height={1} fill={TONE[h.tone]} />
        })}
        {coordinates &&
          SQUARES.filter(([x, y]) => y === 7 || x === 0).map(([x, y]) => (
            <g key={`c${x}${y}`} fontSize={0.2} fontWeight={700} fill={(x + y) % 2 === 0 ? board.dark : board.light}>
              {y === 7 && (
                <text x={x + 0.94} y={7.94} textAnchor="end">
                  {String.fromCharCode(97 + x)}
                </text>
              )}
              {x === 0 && (
                <text x={0.06} y={y + 0.24}>
                  {8 - y}
                </text>
              )}
            </g>
          ))}
      </svg>
      {pieces.map((piece) => {
        const [x, y] = squareXY(piece.square)
        return (
          <PieceImage
            key={piece.id}
            code={piece.code}
            theme={pieceTheme}
            alt=""
            className="demo-piece absolute top-0 left-0"
            style={{ width: '12.5%', height: '12.5%', transform: `translate(${x * 100}%, ${y * 100}%)` }}
          />
        )
      })}
      {arrows.length > 0 && (
        <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
          {arrows.map((arrow) => (
            <Arrow key={`${arrow.from}${arrow.to}${arrow.tone}`} arrow={arrow} />
          ))}
        </svg>
      )}
    </div>
  )
}
