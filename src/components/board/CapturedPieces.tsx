import type { Color, PieceSymbol } from '@/chess'
import { pieceCode } from '@/themes'
import type { PieceTheme } from '@/themes'
import { pieceLabel } from './pieceLabel'
import { PieceImage } from './PieceImage'

/** Display order, lowest value first (pawns, minors, rooks, queens). */
const ORDER: readonly PieceSymbol[] = ['p', 'n', 'b', 'r', 'q']

interface CapturedPiecesProps {
  /** Captured piece types (all of `capturedColor`). */
  pieces: readonly PieceSymbol[]
  /** Color of the captured pieces (the opponent of the capturing side). */
  capturedColor: Color
  /** Material advantage of the capturing side, shown as "+N" when positive. */
  advantage: number
  theme: PieceTheme
}

/** Captured pieces grouped by type, with the material difference. Uses the active piece theme. */
export function CapturedPieces({ pieces, capturedColor, advantage, theme }: CapturedPiecesProps) {
  const groups = ORDER.map((type) => ({ type, count: pieces.filter((piece) => piece === type).length })).filter(
    (group) => group.count > 0,
  )
  const summary = groups
    .map(({ type, count }) => `${count} ${pieceLabel(pieceCode(capturedColor, type)).split(' ')[1] ?? type}${count > 1 ? 's' : ''}`)
    .join(', ')

  return (
    <div className="flex min-w-0 items-center gap-1.5" aria-label={summary.length > 0 ? `Captured: ${summary}` : 'No captures'}>
      <div className="flex min-w-0 items-center gap-1" aria-hidden="true">
        {groups.map(({ type, count }) => (
          <span key={type} className="flex items-center">
            {Array.from({ length: count }, (_, index) => (
              <PieceImage
                key={index}
                code={pieceCode(capturedColor, type)}
                theme={theme}
                alt=""
                className={index > 0 ? '-ml-2.5' : undefined}
                style={{
                  width: 20,
                  height: 20,
                  // Dark pieces need a light edge to stay readable on the dark UI.
                  filter: capturedColor === 'b' ? 'drop-shadow(0 0 1px rgba(255, 255, 255, 0.7))' : undefined,
                }}
              />
            ))}
          </span>
        ))}
      </div>
      {advantage > 0 && (
        <span className="text-xs font-semibold text-fg-muted" aria-label={`Material advantage ${advantage}`}>
          +{advantage}
        </span>
      )}
    </div>
  )
}
