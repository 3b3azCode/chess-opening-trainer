import { AlertTriangle, ArrowLeft, RotateCcw, X } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useI18n } from '@/i18n'
import { reviewStore, useReviewStore } from '@/review/review.store'
import { useEngineStore } from '@/stores/engine.store'
import type { WhiteScore } from '@/engine'
import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import { badgeKindOf } from '@/review/badges'
import { Avatar } from './Avatar'
import { EvalGraph } from './EvalGraph'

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
          <ProgressRing percent={progress === null ? null : percent} />
          <div aria-live="polite" className="space-y-1">
            <p className="text-sm font-semibold">
              {progress === null ? m.review.loading.startingEngine : m.review.loading.analyzing(engineName ?? 'Stockfish', threads, percent)}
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
              className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm ${index === 0 ? 'animate-fade-up bg-elevated' : 'text-fg-muted'}`}
              style={{ opacity: 1 - index * 0.2 }}
            >
              <span className="w-10 text-start text-xs tabular-nums text-fg-subtle">{move.moveNumber}{move.color === 'w' ? '.' : '…'}</span>
              <span className="flex-1 text-start font-semibold" dir="ltr">{move.san}</span>
              <span className="text-xs">{m.review.summary.categories[move.category]}</span>
              <MoveClassificationBadge kind={badgeKindOf(move.category)} label={m.review.summary.categories[move.category]} size={18} />
            </li>
          ))}
        </ul>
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

/** Real progress (completed half-moves / total). null = the engine is still starting. */
function ProgressRing({ percent }: { percent: number | null }) {
  const radius = 34
  const circumference = 2 * Math.PI * radius
  const value = percent ?? 0
  return (
    <span className="relative grid size-[84px] place-items-center">
      <svg viewBox="0 0 84 84" className={`absolute inset-0 -rotate-90 ${percent === null ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true">
        <circle cx="42" cy="42" r={radius} fill="none" stroke="var(--color-elevated)" strokeWidth="6" />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={percent === null ? circumference * 0.75 : circumference * (1 - value / 100)}
          style={{ transition: 'stroke-dashoffset 400ms ease-out' }}
        />
      </svg>
      {percent !== null && <span className="relative text-lg font-extrabold tabular-nums">{percent}%</span>}
    </span>
  )
}
