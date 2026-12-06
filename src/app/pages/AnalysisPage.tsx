import { useEffect } from 'react'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { FreeMovementPanel } from '@/components/workspace/FreeMovementPanel'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { chessStore } from '@/stores/chess.store'
import { engineStore } from '@/stores/engine.store'

/**
 * The Analysis route hosts the free movement board with optional Stockfish analysis
 * (moved here from /practice in Phase 5). Full analysis features arrive in Phase 6.
 */
export function AnalysisPage() {
  useBoardShortcuts(chessStore)
  // Follow the board while this page is mounted. StrictMode's double mount is harmless:
  // disconnect only cancels searches; the single engine worker is owned by engineStore.
  useEffect(() => engineStore.getState().connect(chessStore), [])
  return (
    <ChessWorkspace
      store={chessStore}
      engine={engineStore}
      panel={<FreeMovementPanel store={chessStore} engine={engineStore} />}
    />
  )
}
