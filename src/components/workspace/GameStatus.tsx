import { AlertCircle, History, X } from 'lucide-react'
import type { ChessError, GameSnapshot } from '@/chess'
import { moveLabel } from './moveRows'
import { statusText } from './statusText'

interface GameStatusProps {
  snapshot: GameSnapshot
  error: ChessError | null
  onDismissError: () => void
}

export function GameStatus({ snapshot, error, onDismissError }: GameStatusProps) {
  const tone = snapshot.status.isGameOver
    ? 'text-warning'
    : snapshot.status.isCheck
      ? 'text-danger'
      : 'text-fg'
  const viewing = !snapshot.isLive

  return (
    <div className="space-y-2 border-b border-line px-4 py-3">
      <p role="status" aria-live="polite" className={`text-sm font-semibold ${tone}`}>
        {statusText(snapshot)}
      </p>
      {viewing && (
        <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
          <History className="size-3.5 shrink-0" aria-hidden="true" />
          {snapshot.lastMove === null
            ? 'Viewing the start position.'
            : `Viewing after ${moveLabel(snapshot.lastMove)}.`}{' '}
          Go to the latest move to continue playing.
        </p>
      )}
      {error !== null && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-sm border border-danger/40 bg-danger/10 px-2.5 py-2 text-xs text-fg"
        >
          <AlertCircle className="mt-px size-3.5 shrink-0 text-danger" aria-hidden="true" />
          <span className="flex-1">{error.message}</span>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss message"
            className="rounded-sm text-fg-subtle hover:text-fg"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
