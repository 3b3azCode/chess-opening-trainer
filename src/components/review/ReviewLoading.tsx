import { AlertTriangle, ArrowLeft, Loader2, RotateCcw, X } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useI18n } from '@/i18n'
import { reviewStore, useReviewStore } from '@/review/review.store'
import { useEngineStore } from '@/stores/engine.store'
import { Avatar } from './Avatar'

/** Genuine loading screen: every number here is real analysis progress, never a timer. */
export function ReviewLoading() {
  const { m } = useI18n()
  const { phase, progress, error, game, partial, fromCache } = useReviewStore(
    useShallow((s) => ({ phase: s.phase, progress: s.progress, error: s.error, game: s.game, partial: s.partial, fromCache: s.fromCache })),
  )
  const engineName = useEngineStore((s) => s.engineName)
  const threads = useEngineStore((s) => s.applied?.threads ?? null)
  const actions = reviewStore.getState()
  const total = progress?.total ?? 0
  const done = progress?.completed ?? partial.length
  const percent = total === 0 ? 0 : Math.min(100, Math.round((done / total) * 100))
  const failed = phase === 'error'
  const cancelled = phase === 'cancelled'

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 p-6 text-center" data-testid="review-loading" data-phase={phase}>
      {game !== null && (
        <div className="flex items-center gap-3" dir="ltr">
          <Avatar name={game.white.username} size={44} />
          <span className="text-sm font-bold">
            {game.white.username} <span className="text-fg-subtle">vs</span> {game.black.username}
          </span>
          <Avatar name={game.black.username} size={44} />
        </div>
      )}

      {failed ? (
        <>
          <AlertTriangle className="size-8 text-danger" aria-hidden="true" />
          <h2 className="text-base font-bold">{m.review.loading.errorTitle}</h2>
          <p role="alert" className="max-w-xs text-sm text-fg-muted">
            {error}
          </p>
        </>
      ) : cancelled ? (
        <p className="max-w-xs text-sm text-fg-muted">{m.review.loading.cancelled}</p>
      ) : (
        <>
          <Loader2 className="size-8 animate-spin text-accent motion-reduce:animate-none" aria-hidden="true" />
          <div aria-live="polite" className="space-y-1">
            <p className="text-sm font-semibold">
              {progress === null ? m.review.loading.startingEngine : m.review.loading.analyzing(engineName ?? 'Stockfish', threads, percent)}
            </p>
            {progress !== null && <p className="text-xs text-fg-muted">{m.review.loading.halfMoves(done, total)}</p>}
            {progress?.currentPly !== null && progress?.currentPly !== undefined && progress.currentSan !== null && (
              <p className="text-xs text-fg-subtle" dir="ltr">
                {m.review.loading.current(progress.currentPly, progress.currentSan, progress.depth)}
              </p>
            )}
            {fromCache && <p className="text-xs text-fg-subtle">{m.review.loading.fromSaved}</p>}
          </div>
        </>
      )}

      {(progress !== null || cancelled) && (
        <div
          role="progressbar"
          aria-label={m.review.loading.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-elevated"
        >
          <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${percent}%` }} />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        {(phase === 'analyzing' || phase === 'engine-loading') && (
          <button type="button" onClick={() => actions.cancelReview()} className="flex items-center gap-1.5 rounded-md bg-elevated px-3 py-1.5 text-sm font-semibold hover:bg-line">
            <X className="size-4" aria-hidden="true" />
            {m.review.loading.cancel}
          </button>
        )}
        {(failed || cancelled) && (
          <button type="button" onClick={() => void actions.retryReview()} className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-sm font-bold text-on-accent hover:bg-accent-hover">
            <RotateCcw className="size-4" aria-hidden="true" />
            {cancelled ? m.review.loading.resume : m.review.loading.retry}
          </button>
        )}
        <button type="button" onClick={() => actions.closeReview()} className="flex items-center gap-1.5 rounded-md bg-elevated px-3 py-1.5 text-sm font-semibold hover:bg-line">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {m.review.loading.back}
        </button>
      </div>
    </div>
  )
}
