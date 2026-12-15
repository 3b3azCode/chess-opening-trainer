import { Compass, Undo2 } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import { MoveClassificationOverlay } from '@/components/training/MoveClassificationOverlay'
import { EnginePanel } from '@/components/analysis/EnginePanel'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { VariationMoveList } from '@/components/workspace/VariationMoveList'
import { WorkspaceControls } from '@/components/workspace/WorkspaceControls'
import { useClassificationBadges } from '@/features/review/useClassificationBadges'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { useI18n } from '@/i18n'
import type { Square } from '@/chess'
import type { ChessStore } from '@/stores/chess.store'
import { engineStore } from '@/stores/engine.store'

interface ExplorationViewProps {
  store: StoreApi<ChessStore>
  onReturn: () => void
}

export function ExplorationView({ store, onReturn }: ExplorationViewProps) {
  const { m } = useI18n()
  useBoardShortcuts(store)
  useEffect(() => engineStore.getState().connect(store), [store])
  const badges = useClassificationBadges(store)
  const boardOrientation = useStore(store, (s) => s.orientation)
  return (
    <ChessWorkspace
      store={store}
      engine={engineStore}
      boardOverlay={
        badges.current === null ? null : (
          <MoveClassificationOverlay square={badges.current.square as Square} orientation={boardOrientation} kind={badges.current.badge.kind} label={badges.current.badge.label} />
        )
      }
      panel={
        <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto" data-testid="exploration">
          <header className="border-b border-line px-4 py-3">
            <h1 className="flex items-center gap-2 text-base font-bold">
              <SmoothIcon icon={Compass} className="size-4 text-secondary" />
              {m.review.explore.title}
            </h1>
            <p className="mt-1 text-sm text-fg-muted">{m.review.explore.banner}</p>
          </header>
          <EnginePanel engine={engineStore} />
          <VariationMoveList store={store} badgeFor={badges.badgeFor} className="max-h-72 min-h-24 lg:max-h-none lg:flex-1" />
          <WorkspaceControls store={store} />
          <div className="border-t border-line p-3">
            <button type="button" onClick={onReturn} title={m.review.explore.resumeHint} className="flex w-full items-center justify-center gap-2 rounded-md bg-accent py-2.5 text-sm font-extrabold text-on-accent hover:bg-accent-hover" data-testid="exploration-return">
              <SmoothIcon icon={Undo2} className="size-4" />
              {m.review.explore.resumeTraining}
            </button>
          </div>
        </div>
      }
    />
  )
}
