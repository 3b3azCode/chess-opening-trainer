import { Info } from 'lucide-react'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'

/**
 * Phase 2: the Practice route hosts a free movement board preview.
 * Real practice modes (hints, drills, repertoire checks) arrive in Phase 5.
 */
export function PracticePage() {
  return (
    <ChessWorkspace
      panel={
        <>
          <header className="border-b border-line px-4 py-3">
            <h1 className="text-base font-bold">Chess Workspace</h1>
            <p className="text-sm text-fg-muted">Free Movement</p>
          </header>
          <div className="flex gap-2 px-4 py-3 text-xs text-fg-subtle">
            <Info className="mt-px size-4 shrink-0" aria-hidden="true" />
            <p>
              Free movement board preview. Moves are not checked against any opening and no session is
              recorded. Training modes arrive in Phase 5.
            </p>
          </div>
        </>
      }
    />
  )
}
