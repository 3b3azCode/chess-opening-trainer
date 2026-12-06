import type { StoreApi } from 'zustand/vanilla'
import { createBranchingService, createChessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'

/**
 * A separate branching board seeded from the paused session's line and current position.
 * The session itself is never touched: it is paused (opponent timer cancelled) and resumed as-is.
 */
export function createExplorationStore(source: StoreApi<ChessStore>): StoreApi<ChessStore> {
  const exploration = createChessStore(createBranchingService())
  const snapshot = source.getState().snapshot
  const pgn = source.getState().exportPgn('main-line')
  if (snapshot.moves.length > 0 && exploration.getState().loadPgn(pgn)) exploration.getState().goTo(snapshot.cursor)
  exploration.getState().setOrientation(source.getState().orientation)
  return exploration
}
