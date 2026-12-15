import { AlertTriangle, ArrowLeft, RotateCcw, X } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useShallow } from 'zustand/react/shallow'
import { useI18n } from '@/i18n'
import { reviewStore, useReviewStore } from '@/review/review.store'
import { useEngineStore } from '@/stores/engine.store'
import type { WhiteScore } from '@/engine'
import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import { badgeKindOf } from '@/review/badges'
import { Avatar } from './Avatar'
import { EvalGraph } from './EvalGraph'
import { Ring } from './Ring'

/** Genuine loading screen: every number here is real analysis progress, never a timer. */
export function ReviewLoading() {
  const { m } = useI18n()
  const { phase, progress, error, game, partial, fromCache } = useReviewStore(
    useShallow((s) => ({ phase: s.phase, progress: s.progress, error: s.error, game: s.game, partial: s.partial, fromCache: s.fromCache })),
  )
  const sharedName = useEngineStore((s) => s.engineName)
  const sharedThreads = useEngineStore((s) => s.applied?.threads ?? null)
  const analyzer = useReviewStore((s) => s.analyzer)
  const actions = reviewStore.getState()
  const total = progress?.total ?? 0
  const done = progress?.completed ?? partial.length
  // Two real stages: the scan of every position, then deeper checks of the critical moves.
  // The ring gives the scan 80 % and the verification 20 % (stage weights, not a timer).
  const stageShare = total === 0 ? 0 : Math.min(1, done / total)
  const percent = progress === null ? 0 : progress.stage === 'scan' ? Math.round(stageShare * 80) : 80 + Math.round(stageShare * 20)
  const plies = progress?.stage === 'scan' ? total : partial.length
  const failed = phase === 'error'
  // Live graph from the moves analyzed so far (real evaluations; unanalyzed plies stay empty).
  const evals: (WhiteScore | null)[] = Array.from({ length: Math.max(plies, partial.length) + 1 }, () => null)
  if (partial[0] !== undefined) evals[0] = partial[0].evalBefore
  partial.forEach((move, index) => {
    evals[index + 1] = move.evalAfter
  })
  const recent = partial.slice(-4).reverse()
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
          <SmoothIcon icon={AlertTriangle} className="size-8 text-danger" />
          <h2 className="text-base font-bold">{m.review.loading.errorTitle}</h2>
          <p role="alert" className="max-w-xs text-sm text-fg-muted">
            {error}
          </p>
        </>
      ) : cancelled ? (
        <p className="max-w-xs text-sm text-fg-muted">{m.review.loading.cancelled}</p>
      ) : (
        <>
          <ProgressRing percent={progress === null ? null : percent} />
          <div aria-live="polite" className="space-y-1">
            <p className="text-sm font-semibold">
              {progress === null ? m.review.loading.startingEngine : analyzer !== null && analyzer.workers > 1
                  ? m.review.loading.analyzingParallel(analyzer.name, analyzer.workers, percent)
                  : m.review.loading.analyzing(analyzer?.name ?? sharedName ?? 'Stockfish', analyzer?.threads ?? sharedThreads, percent)}
            </p>
            {progress !== null && (
              <p className="text-xs text-fg-muted">{progress.stage === 'scan' ? m.review.loading.halfMoves(done, total) : m.review.loading.verifying(done, total)}</p>
            )}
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
          className="w-full max-w-sm"
        >
          {partial.length > 0 && (
            <div className="pointer-events-none animate-fade-in">
              <EvalGraph evals={evals} moves={partial} currentPly={partial.length} onSelect={() => undefined} height={56} />
            </div>
          )}
        </div>
      )}

      {recent.length > 0 && !failed && (
        <ul className="w-full max-w-sm space-y-1" aria-label={m.review.loading.progress}>
          {recent.map((move, index) => (
            <li
              key={move.ply}
              className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm ${index === 0 ? 'animate-fade-up bg-fg/[0.06]' : 'text-fg-muted'}`}
              style={{ opacity: 1 - index * 0.2 }}
            >
              <span className="w-10 text-start text-xs tabular-nums text-fg-subtle">{move.moveNumber}{move.color === 'w' ? '.' : '…'}</span>
              <span className="flex-1 text-start font-semibold" dir="ltr">{move.san}</span>
              <span className="text-xs">{m.review.summary.categories[move.category]}</span>
              <MoveClassificationBadge kind={badgeKindOf(move.category)} label={m.review.summary.categories[move.category]} size={20} />
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        {(phase === 'analyzing' || phase === 'engine-loading') && (
          <button type="button" onClick={() => actions.cancelReview()} className="flex items-center gap-1.5 min-h-10 rounded-sm bg-fg/[0.07] px-3 text-sm font-semibold transition-colors hover:bg-fg/[0.14] max-lg:min-h-11">
            <SmoothIcon icon={X} className="size-4" />
            {m.review.loading.cancel}
          </button>
        )}
        {(failed || cancelled) && (
          <button type="button" onClick={() => void actions.retryReview()} className="flex items-center gap-1.5 min-h-10 rounded-sm bg-accent px-3 text-sm font-semibold max-lg:min-h-11 text-on-accent hover:bg-accent-hover">
            <SmoothIcon icon={RotateCcw} className="size-4" />
            {cancelled ? m.review.loading.resume : m.review.loading.retry}
          </button>
        )}
        <button type="button" onClick={() => actions.closeReview()} className="flex items-center gap-1.5 min-h-10 rounded-sm bg-fg/[0.07] px-3 text-sm font-semibold transition-colors hover:bg-fg/[0.14] max-lg:min-h-11">
          <SmoothIcon icon={ArrowLeft} className="size-4 rtl:rotate-180" />
          {m.review.loading.back}
        </button>
      </div>
    </div>
  )
}

/** Real progress (completed half-moves / total). null = the engine is still starting. */
function ProgressRing({ percent }: { percent: number | null }) {
  return (
    <Ring value={percent ?? 0} size={92} color="var(--color-secondary)" busy={percent === null}>
      {percent !== null && <span className="relative text-xl font-semibold tabular-nums">{percent}%</span>}
    </Ring>
  )
}
