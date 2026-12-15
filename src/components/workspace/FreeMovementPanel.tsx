import { ArrowLeft, Info } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { EnginePanel } from '@/components/analysis/EnginePanel'
import { OpeningInfo } from '@/components/openings/OpeningInfo'
import { useI18n } from '@/i18n'
import type { ChessStore } from '@/stores/chess.store'
import type { EngineStore } from '@/stores/engine.store'
import { GameStatus } from './GameStatus'
import type { MoveBadge } from './MoveHistory'
import { VariationMoveList } from './VariationMoveList'
import { PositionIO } from './PositionIO'
import { WorkspaceControls } from './WorkspaceControls'

interface FreeMovementPanelProps {
  store: StoreApi<ChessStore>
  /** Optional engine store: adds the engine status, controls and candidate moves. */
  engine?: StoreApi<EngineStore>
  /** Optional classification badge per move-tree node (free analysis, review). */
  badgeFor?: (nodeId: string) => MoveBadge | null
  /** Optional back link, shown as an arrow before the title. */
  back?: { to: string; label: string }
}

/** Right panel of the analysis (free movement) board: status, moves, controls, FEN / PGN. */
export function FreeMovementPanel({ store, engine, badgeFor, back }: FreeMovementPanelProps) {
  const { m } = useI18n()
  const { snapshot, lastError } = useStore(
    store,
    useShallow((state) => ({ snapshot: state.snapshot, lastError: state.lastError })),
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      {/* One row: back, title, and the free play note (its full meaning on hover). */}
      <header className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        {back !== undefined && (
          <Link
            to={back.to}
            aria-label={back.label}
            title={back.label}
            className="-ms-1.5 grid size-8 shrink-0 place-items-center rounded-sm text-fg-muted transition-colors hover:bg-elevated hover:text-fg max-lg:size-11"
          >
            <SmoothIcon icon={ArrowLeft} className="size-4 rtl:rotate-180" />
          </Link>
        )}
        <h1 className="truncate text-base font-bold">{m.analysis.title}</h1>
        <p
          className="ms-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1 text-xs text-fg-subtle"
          title={m.workspace.freePlayTitle}
        >
          <SmoothIcon icon={Info} className="size-3.5 shrink-0" />
          {m.workspace.freePlay}
        </p>
      </header>
      <GameStatus snapshot={snapshot} error={lastError} onDismissError={() => store.getState().clearError()} />
      <OpeningInfo store={store} />
      {engine !== undefined && <EnginePanel engine={engine} />}
      <VariationMoveList
        store={store}
        badgeFor={badgeFor}
        className="max-h-72 min-h-24 lg:max-h-none lg:flex-1"
      />
      <WorkspaceControls store={store} navBelowLg={false} />
      <PositionIO store={store} />
    </div>
  )
}
