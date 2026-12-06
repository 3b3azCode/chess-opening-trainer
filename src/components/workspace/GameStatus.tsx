import { AlertCircle, History, X } from 'lucide-react'
import type { ChessError, GameSnapshot } from '@/chess'
import { useI18n } from '@/i18n'
import { moveLabel } from './moveRows'
import { statusText } from './statusText'

interface GameStatusProps {
  snapshot: GameSnapshot
  error: ChessError | null
  onDismissError: () => void
}

export function GameStatus({ snapshot, error, onDismissError }: GameStatusProps) {
  const { m } = useI18n()
  const tone = snapshot.status.isGameOver
    ? 'text-warning'
    : snapshot.status.isCheck
      ? 'text-danger'
      : 'text-fg'
  const viewing = !snapshot.isLive

  return (
    <div className="space-y-2 border-b border-line px-4 py-3">
      <p role="status" aria-live="polite" className={`text-sm font-semibold ${tone}`}>
        {statusText(snapshot, m)}
      </p>
      {viewing && (
        <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
          <History className="size-3.5 shrink-0" aria-hidden="true" />
          {snapshot.lastMove === null
            ? m.status.viewingStart
            : m.status.viewingAfter(moveLabel(snapshot.lastMove))}{' '}
          {m.status.goLive}
        </p>
      )}
      {error !== null && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-sm border border-danger/40 bg-danger/10 px-2.5 py-2 text-xs text-fg"
        >
          <AlertCircle className="mt-px size-3.5 shrink-0 text-danger" aria-hidden="true" />
          <span className="flex-1">{m.errors?.[error.code] ?? error.message}</span>
          <button
            type="button"
            onClick={onDismissError}
            aria-label={m.status.dismiss}
            className="rounded-sm text-fg-subtle hover:text-fg"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
