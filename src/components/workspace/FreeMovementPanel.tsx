import { Info } from 'lucide-react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { EnginePanel } from '@/components/analysis/EnginePanel'
import { OpeningInfo } from '@/components/openings/OpeningInfo'
import type { ChessStore } from '@/stores/chess.store'
import type { EngineStore } from '@/stores/engine.store'
import { GameStatus } from './GameStatus'
import { MoveHistory } from './MoveHistory'
import { PositionIO } from './PositionIO'
import { WorkspaceControls } from './WorkspaceControls'

interface FreeMovementPanelProps {
  store: StoreApi<ChessStore>
  /** Optional engine store: adds the engine status, controls and candidate moves. */
  engine?: StoreApi<EngineStore>
}

/** Right panel of the free movement board: status, moves, controls, FEN / PGN. */
export function FreeMovementPanel({ store, engine }: FreeMovementPanelProps) {
  const { snapshot, lastError } = useStore(
    store,
    useShallow((state) => ({ snapshot: state.snapshot, lastError: state.lastError })),
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      <header className="border-b border-line px-4 py-3">
        <h1 className="text-base font-bold">Chess Workspace</h1>
        <p className="text-sm text-fg-muted">Free Movement</p>
        <p
          className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1 text-xs text-fg-subtle"
          title="Moves are not graded and nothing is recorded. Training modes arrive in Phase 5."
        >
          <Info className="size-3.5 shrink-0" aria-hidden="true" />
          Free play · not graded
        </p>
      </header>
      <GameStatus snapshot={snapshot} error={lastError} onDismissError={() => store.getState().clearError()} />
      <OpeningInfo store={store} />
      {engine !== undefined && <EnginePanel engine={engine} />}
      <MoveHistory
        moves={snapshot.moves}
        cursor={snapshot.cursor}
        onSelect={(ply) => store.getState().goTo(ply)}
        className="max-h-72 min-h-24 lg:max-h-none lg:flex-1"
      />
      <WorkspaceControls store={store} />
      <PositionIO store={store} />
    </div>
  )
}
