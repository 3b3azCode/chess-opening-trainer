import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { FreeMovementPanel } from '@/components/workspace/FreeMovementPanel'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { chessStore } from '@/stores/chess.store'

/**
 * Phase 2: the Practice route hosts a free movement board preview.
 * Real practice modes (hints, drills, repertoire checks) arrive in Phase 5.
 */
export function PracticePage() {
  useBoardShortcuts(chessStore)
  return <ChessWorkspace store={chessStore} panel={<FreeMovementPanel store={chessStore} />} />
}
