import { ArrowLeft } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { MoveClassificationOverlay } from '@/components/training/MoveClassificationOverlay'
import { BoardNavBar } from '@/components/workspace/BoardNavBar'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { FreeMovementPanel } from '@/components/workspace/FreeMovementPanel'
import { useClassificationBadges } from '@/features/review/useClassificationBadges'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { useI18n } from '@/i18n'
import { chessStore, useChessStore } from '@/stores/chess.store'
import { engineStore } from '@/stores/engine.store'
import { recordUsage } from '@/stores/usage'
import type { Square } from '@/chess'

/** Free analysis board: free movement, variations, Stockfish evaluation and badges on played moves. */
export function FreeAnalysisPage() {
  const { m } = useI18n()
  useBoardShortcuts(chessStore)
  useEffect(() => engineStore.getState().connect(chessStore), [])
  // Counts once per visit, when a move is made or a game is loaded (not for just opening the page).
  useEffect(() => {
    let moves = chessStore.getState().snapshot.moves.length
    const stop = chessStore.subscribe(({ snapshot }) => {
      const grew = snapshot.moves.length > moves
      moves = snapshot.moves.length
      if (!grew) return
      stop()
      recordUsage('analyses')
    })
    return stop
  }, [])
  const badges = useClassificationBadges(chessStore)
  const orientation = useChessStore((s) => s.orientation)
  return (
    <ChessWorkspace
      store={chessStore}
      engine={engineStore}
      mobileControls={<BoardNavBar store={chessStore} />}
      swipeNavigation
      boardOverlay={
        badges.current === null ? null : (
          <MoveClassificationOverlay square={badges.current.square as Square} orientation={orientation} kind={badges.current.badge.kind} label={badges.current.badge.label} />
        )
      }
      panel={
        <div className="flex min-h-0 flex-1 flex-col">
          <Link to="/analysis" className="flex items-center gap-1.5 border-b border-line px-4 py-2 text-xs font-semibold text-secondary hover:bg-elevated">
            <SmoothIcon icon={ArrowLeft} className="size-3.5 rtl:rotate-180" />
            {m.review.free.back}
          </Link>
          <FreeMovementPanel store={chessStore} engine={engineStore} badgeFor={badges.badgeFor} />
        </div>
      }
    />
  )
}
