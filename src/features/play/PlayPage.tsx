import { Cpu } from 'lucide-react'
import { useEffect, useLayoutEffect } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { useStore } from 'zustand'
import type { Square } from '@/chess'
import { Avatar } from '@/components/review/Avatar'
import { MoveClassificationOverlay } from '@/components/training/MoveClassificationOverlay'
import { PlayPanel } from '@/components/play/PlayPanel'
import { PlaySetup } from '@/components/play/PlaySetup'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { useClassificationBadges } from '@/features/review/useClassificationBadges'
import { gameFromPgn } from '@/games/game-import.service'
import { useI18n } from '@/i18n'
import { playStore, usePlayStore } from '@/play/play.store'
import { reviewStore } from '@/review/review.store'
import { createChessStore } from '@/stores/chess.store'
import { engineStore } from '@/stores/engine.store'
import { recordUsageOnce } from '@/stores/usage'

const idleChess = createChessStore()

/** /play: setup screen, then the game workspace. The game survives leaving and returning to the page. */
export function PlayPage() {
  const phase = usePlayStore((s) => s.phase)
  const chess = usePlayStore((s) => s.chess)
  const inSetup = phase === 'setup'
  // The setup, a game and a rematch each start at the top: the page kept the scroll position of the
  // start button, which left the board partly above the screen on phones.
  useLayoutEffect(() => {
    const page = document.querySelector('main')
    if (page !== null) page.scrollTop = 0
  }, [inSetup, chess])
  return phase === 'setup' ? <PlaySetup /> : <PlayGame />
}

function PlayGame() {
  const { m } = useI18n()
  const navigate = useNavigate()
  const { chess, phase, coach, level, userColor, thinking } = usePlayStore(
    useShallow((s) => ({ chess: s.chess, phase: s.phase, coach: s.config.coach, level: s.config.level, userColor: s.userColor, thinking: s.thinking })),
  )
  const store = chess ?? idleChess
  const snapshot = useStore(store, (s) => s.snapshot)
  const orientation = useStore(store, (s) => s.orientation)
  // The coach (evaluation bar, move badges, best-move arrows) only exists when it was switched on.
  useEffect(() => (coach && chess !== null ? engineStore.getState().connect(chess) : undefined), [coach, chess])
  // A game counts as played once the user has made a move in it.
  const moved = chess !== null && snapshot.moves.some((move) => move.color === userColor)
  useEffect(() => {
    if (moved) recordUsageOnce(chess, 'games')
  }, [moved, chess])
  const badges = useClassificationBadges(coach ? chess : null)

  const review = (): void => {
    try {
      void reviewStore.getState().openGame(gameFromPgn(playStore.getState().exportPgn()), 'You')
      navigate('/analysis')
    } catch {
      // A game without moves cannot be reviewed; the button is hidden in that case.
    }
  }

  const bar = (color: 'w' | 'b', captures: ReactNode) => {
    const mine = color === userColor
    const name = mine ? m.play.game.you : m.play.game.computer(m.play.setup.levels[level].name)
    const toMove = snapshot.turn === color && phase === 'playing'
    return (
      <div className="flex h-10 min-w-0 items-center gap-2.5" data-testid={`player-bar-${color}`}>
        {mine ? (
          <Avatar name={m.play.game.you} size={30} />
        ) : (
          <span className="grid size-[30px] shrink-0 place-items-center rounded-[30%] bg-elevated">
            <SmoothIcon icon={Cpu} className="size-[18px] text-fg-muted" />
          </span>
        )}
        <div className="flex min-w-0 flex-col justify-center">
          <div className="flex min-w-0 items-center gap-2 leading-tight">
            <span aria-hidden="true" className={`size-3 shrink-0 rounded-[4px] border ${color === 'w' ? 'border-fg-muted bg-white' : 'border-fg-subtle bg-[#1f1e1b]'}`} />
            <span className={`truncate text-sm ${mine ? 'font-semibold' : 'font-medium text-fg-muted'}`}>{name}</span>
            {toMove && (
              <span className="ms-1 flex items-center gap-1 text-[11px] font-semibold text-secondary">
                <span className={`size-1.5 rounded-full bg-secondary ${thinking && !mine ? 'animate-pulse' : ''}`} aria-hidden="true" />
              </span>
            )}
          </div>
          {captures}
        </div>
      </div>
    )
  }

  const mayMove = phase === 'playing' && snapshot.isLive && snapshot.turn === userColor && !thinking

  return (
    <ChessWorkspace
      store={store}
      engine={coach ? engineStore : undefined}
      boardInteractive={mayMove}
      renderPlayerBar={bar}
      boardOverlay={
        !coach || badges.current === null ? null : (
          <MoveClassificationOverlay square={badges.current.square as Square} orientation={orientation} kind={badges.current.badge.kind} label={badges.current.badge.label} />
        )
      }
      panelClassName="glass-panel lg:w-80 xl:w-96"
      panel={<PlayPanel badgeFor={badges.badgeFor} onReview={review} />}
    />
  )
}
