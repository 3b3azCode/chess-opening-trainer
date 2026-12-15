import type { ReactNode } from 'react'
import type { Color } from '@/chess'
import type { ImportedPlayer } from '@/games/game.types'
import { useI18n } from '@/i18n'
import { Avatar } from './Avatar'

interface ReviewPlayerBarProps {
  color: Color
  player: ImportedPlayer
  /** Side to move in the displayed position. */
  turn: Color
  /** The reviewed player (the searched username). */
  reviewed: boolean
  isGameOver: boolean
  /** The pieces this player has taken, shown under the name. */
  captures?: ReactNode
}

/** Player strip above/below the board: avatar, name, rating and a colour chip (never a made-up value). */
export function ReviewPlayerBar({ color, player, turn, reviewed, isGameOver, captures }: ReviewPlayerBarProps) {
  const { m } = useI18n()
  return (
    <div className="flex h-10 min-w-0 items-center gap-2.5" data-testid={`player-bar-${color}`}>
      <Avatar name={player.username} size={30} />
      <div className="flex min-w-0 flex-col justify-center">
        <div className="flex min-w-0 items-center gap-2 leading-tight">
          <span
            aria-hidden="true"
            className={`size-3 shrink-0 rounded-[4px] border ${color === 'w' ? 'border-fg-muted bg-white' : 'border-fg-subtle bg-[#1f1e1b]'}`}
          />
          <span className={`truncate text-sm ${reviewed ? 'font-semibold' : 'font-medium text-fg-muted'}`} dir="ltr">
            {player.username}
          </span>
          {player.rating !== null && <span className="text-sm text-fg-subtle tabular-nums">({player.rating})</span>}
          {color === turn && !isGameOver && (
            <span className="ms-1 flex items-center gap-1 text-xs font-semibold text-secondary">
              <span className="size-1.5 rounded-full bg-secondary" aria-hidden="true" />
              {m.review.game.toMove}
            </span>
          )}
        </div>
        {captures}
      </div>
    </div>
  )
}
