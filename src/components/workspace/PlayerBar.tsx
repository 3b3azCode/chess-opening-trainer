import type { CapturedPieces as CapturedPiecesData, Color } from '@/chess'
import { CapturedPieces } from '@/components/board/CapturedPieces'
import { PieceImage } from '@/components/board/PieceImage'
import { useI18n } from '@/i18n'
import { pieceCode } from '@/themes'
import type { PieceTheme } from '@/themes'

interface PlayerBarProps {
  color: Color
  /** Side to move in the displayed position. */
  turn: Color
  /** Hides the turn marker once the game is over. */
  isGameOver?: boolean
  captured: CapturedPiecesData
  /** Material balance of the displayed position (positive = White ahead). Not an engine score. */
  materialBalance: number
  theme: PieceTheme
}

/** Neutral player strip: side name, turn marker, captured pieces and material difference. */
export function PlayerBar({ color, turn, isGameOver = false, captured, materialBalance, theme }: PlayerBarProps) {
  const { m } = useI18n()
  const name = m.side[color]
  const isTurn = color === turn && !isGameOver
  const advantage = color === 'w' ? materialBalance : -materialBalance

  return (
    <div className="flex h-10 min-w-0 items-center gap-2.5" data-testid={`player-bar-${color}`}>
      <div
        className={`size-8 shrink-0 rounded-sm p-0.5 ${color === 'w' ? 'bg-fg-muted' : 'bg-elevated'}`}
        aria-hidden="true"
      >
        <PieceImage code={pieceCode(color, 'k')} theme={theme} alt="" />
      </div>
      <div className="flex min-w-0 flex-col justify-center">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold leading-tight">{name}</span>
          {isTurn && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-secondary">
              <span className="size-1.5 rounded-full bg-secondary" aria-hidden="true" />
              {m.board.toMove}
            </span>
          )}
        </div>
        <CapturedPieces
          pieces={color === 'w' ? captured.byWhite : captured.byBlack}
          capturedColor={color === 'w' ? 'b' : 'w'}
          advantage={advantage}
          theme={theme}
        />
      </div>
    </div>
  )
}
