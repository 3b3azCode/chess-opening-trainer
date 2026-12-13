import { ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import type { StoreApi } from 'zustand/vanilla'
import { BoardNavBar, NavBarButton } from '@/components/workspace/BoardNavBar'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n } from '@/i18n'
import { reviewStore } from '@/review/review.store'
import type { ChessStore } from '@/stores/chess.store'

/** Game Review's touch navigation below the board (narrow screens): moves, critical moves, flip. */
export function ReviewNavBar({ chess }: { chess: StoreApi<ChessStore> }) {
  const { m } = useI18n()
  const [notice, setNotice] = useState<string | null>(null)
  const critical = (delta: 1 | -1): void => setNotice(reviewStore.getState().stepCritical(delta) ? null : m.review.moves.noMoreCritical)
  return (
    <div>
      <BoardNavBar
        store={chess}
        extra={
          <>
            <NavBarButton label={m.review.moves.previousCritical} onClick={() => critical(-1)}>
              <span aria-hidden="true" className="flex items-center">
                <SmoothIcon icon={ChevronLeft} className="size-3.5" />
                <SmoothIcon icon={TriangleAlert} className="size-4 text-warning" />
              </span>
            </NavBarButton>
            <NavBarButton label={m.review.moves.nextCritical} onClick={() => critical(1)}>
              <span aria-hidden="true" className="flex items-center">
                <SmoothIcon icon={TriangleAlert} className="size-4 text-warning" />
                <SmoothIcon icon={ChevronRight} className="size-3.5" />
              </span>
            </NavBarButton>
          </>
        }
      />
      {notice !== null && (
        <p role="status" className="pt-1 text-center text-xs text-warning">
          {notice}
        </p>
      )}
    </div>
  )
}
