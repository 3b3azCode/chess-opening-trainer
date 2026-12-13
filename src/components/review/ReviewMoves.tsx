import type { CSSProperties } from 'react'
import { ArrowRight, ChevronsLeft, ChevronsRight, ChevronLeft, ChevronRight, FlipVertical2, RotateCcw, TriangleAlert, Undo2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { EnginePanel } from '@/components/analysis/EnginePanel'
import { ShowBestMovesToggle } from '@/components/analysis/ShowBestMovesToggle'
import { MoveClassificationBadge } from '@/components/training/MoveClassificationBadge'
import type { MoveBadge } from '@/components/workspace/MoveHistory'
import { VariationMoveList } from '@/components/workspace/VariationMoveList'
import { useI18n } from '@/i18n'
import { badgeKindOf } from '@/review/badges'
import { reviewStore, useReviewStore } from '@/review/review.store'
import type { ChessStore } from '@/stores/chess.store'
import { engineStore, useEngineStore } from '@/stores/engine.store'
import { categoryColor, evalAtPly, moveAtPly, scoreLabel, useTimelinePosition } from '@/features/review/reviewView'
import { useStore } from 'zustand'
import { EvalGraph } from './EvalGraph'

interface ReviewMovesProps {
  chess: StoreApi<ChessStore>
  badgeFor: (nodeId: string) => MoveBadge | null
}

function IconButton({ label, onClick, disabled = false, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid h-9 flex-1 place-items-center rounded-sm bg-fg/[0.06] transition-colors hover:bg-fg/[0.12] disabled:cursor-not-allowed disabled:opacity-35">
      {children}
    </button>
  )
}

export function ReviewMoves({ chess, badgeFor }: ReviewMovesProps) {
  const { m } = useI18n()
  const { result, partial, perspective } = useReviewStore(useShallow((s) => ({ result: s.result, partial: s.partial, perspective: s.perspective })))
  const position = useTimelinePosition(chess)
  const showBestMoves = useEngineStore((s) => s.showBestMoves)
  const snapshot = useStore(chess, (s) => s.snapshot)
  const [jump, setJump] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const actions = reviewStore.getState()
  const chessActions = chess.getState()
  const move = moveAtPly(result, partial, position.ply)
  const before = evalAtPly(result, partial, Math.max(0, position.ply - 1))
  const after = evalAtPly(result, partial, position.ply)
  const atStart = snapshot.cursor === 0
  const atEnd = snapshot.cursor >= snapshot.moves.length

  const submitJump = (event: FormEvent): void => {
    event.preventDefault()
    setNotice(actions.jumpToSan(jump) ? null : m.review.moves.jumpNotFound)
  }
  const critical = (delta: 1 | -1): void => setNotice(actions.stepCritical(delta) ? null : m.review.moves.noMoreCritical)
  const category = move?.category ?? 'unclassified'
  const label = m.review.summary.categories[category]
  const kind = badgeKindOf(category)

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" data-testid="review-moves">
      <div className="space-y-2 border-b border-fg/[0.08] p-4">
        {position.onMain ? (
          move === null ? (
            <p className="text-sm text-fg-muted">{m.review.moves.startPosition}</p>
          ) : (
            <div data-testid="move-card" className="space-y-2">
              <div className="flex items-center gap-2">
                <MoveClassificationBadge kind={kind} label={label} size={28} />
                <p className="badge-text text-base font-semibold" style={{ '--badge': categoryColor(category) } as CSSProperties} dir="ltr">
                  {m.review.moves.playedLabel(move.san, label)}
                </p>
              </div>
              <p className="text-sm leading-snug text-fg-muted">{m.review.moves.reason(move.reason)}</p>
              {move.forced && <p className="text-xs text-fg-subtle">{m.review.moves.forcedMove}</p>}
              <dl className="grid grid-cols-3 gap-2 text-xs [&>div]:rounded-sm [&>div]:bg-fg/[0.045] [&>div]:px-2.5 [&>div]:py-1.5 [&_dd]:text-sm [&_dd]:font-semibold [&_dd]:tabular-nums">
                <div>
                  <dt className="text-fg-subtle">{m.review.moves.evalBefore}</dt>
                  <dd><bdi dir="ltr">{scoreLabel(before)}</bdi></dd>
                </div>
                <div>
                  <dt className="text-fg-subtle">{m.review.moves.evalAfter}</dt>
                  <dd><bdi dir="ltr">{scoreLabel(after)}</bdi></dd>
                </div>
                {move.cpLoss !== null && (
                  <div>
                    <dt className="text-fg-subtle">{m.review.moves.delta}</dt>
                    <dd><bdi dir="ltr">{move.cpLoss > 0 ? '−' : ''}{(move.cpLoss / 100).toFixed(2)}</bdi></dd>
                  </div>
                )}
              </dl>
              {showBestMoves ? (
                move.bestSan !== null && move.bestSan !== move.san && (
                  <p className="text-sm font-semibold">
                    {m.review.moves.bestWas(move.bestSan)}
                    {move.bestLineSan.length > 1 && <bdi dir="ltr" className="mx-2 font-normal text-fg-subtle">{move.bestLineSan.slice(1, 6).join(' ')}</bdi>}
                  </p>
                )
              ) : (
                <p className="text-xs text-fg-subtle">{m.review.moves.linesHidden}</p>
              )}
              {['inaccuracy', 'mistake', 'miss', 'blunder'].includes(move.category) && move.color === perspective && (
                <button
                  type="button"
                  title={m.review.moves.tryAgainTitle}
                  onClick={() => actions.goToOriginalPly(move.ply - 1)}
                  className="flex min-h-9 items-center gap-1.5 rounded-sm bg-accent px-3 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover max-lg:min-h-11"
                >
                  <SmoothIcon icon={RotateCcw} className="size-3.5" />
                  {m.review.moves.tryAgain}
                </button>
              )}
            </div>
          )
        ) : (
          <div className="space-y-2" data-testid="variation-card">
            <p className="text-sm text-fg-muted">{m.review.moves.exploring}</p>
            <button type="button" onClick={() => actions.goToOriginalPly(position.branchPly)} className="flex min-h-9 items-center gap-1.5 rounded-sm bg-fg/[0.06] px-3 text-sm font-semibold transition-colors hover:bg-fg/[0.12] max-lg:min-h-11">
              <SmoothIcon icon={Undo2} className="size-3.5" />
              {m.review.moves.backToGame}
            </button>
            <p className="text-xs font-semibold text-fg-subtle">{m.review.moves.variationEval}</p>
          </div>
        )}
      </div>

      {result !== null && (
        <div className="border-b border-fg/[0.08] p-3">
          <EvalGraph evals={result.evals} moves={result.moves} currentPly={position.ply} inVariation={!position.onMain} onSelect={(ply) => actions.goToOriginalPly(ply)} height={48} />
        </div>
      )}

      {!position.onMain && <EnginePanel engine={engineStore} />}

      {/* Below lg these buttons live under the board (ReviewNavBar). */}
      <div className="border-b border-fg/[0.08] p-3 max-lg:hidden">
        {/* Chess order (left = back) in every language, as under the board. */}
        <div dir="ltr" className="flex gap-1.5">
          <IconButton label={m.review.moves.first} onClick={() => chessActions.goToStart()} disabled={atStart}>
            <SmoothIcon icon={ChevronsLeft} className="size-4" />
          </IconButton>
          <IconButton label={m.review.moves.previous} onClick={() => chessActions.goToPrevious()} disabled={atStart}>
            <SmoothIcon icon={ChevronLeft} className="size-4" />
          </IconButton>
          <IconButton label={m.review.moves.next} onClick={() => chessActions.goToNext()} disabled={atEnd}>
            <SmoothIcon icon={ChevronRight} className="size-4" />
          </IconButton>
          <IconButton label={m.review.moves.last} onClick={() => chessActions.goToLive()} disabled={atEnd}>
            <SmoothIcon icon={ChevronsRight} className="size-4" />
          </IconButton>
          <IconButton label={m.review.moves.previousCritical} onClick={() => critical(-1)}>
            <span aria-hidden="true" className="flex items-center"><SmoothIcon icon={ChevronLeft} className="size-3" /><SmoothIcon icon={TriangleAlert} className="size-3.5" /></span>
          </IconButton>
          <IconButton label={m.review.moves.nextCritical} onClick={() => critical(1)}>
            <span aria-hidden="true" className="flex items-center"><SmoothIcon icon={TriangleAlert} className="size-3.5" /><SmoothIcon icon={ChevronRight} className="size-3" /></span>
          </IconButton>
          <IconButton label={m.review.moves.flip} onClick={() => chessActions.flipBoard()}>
            <SmoothIcon icon={FlipVertical2} className="size-4" />
          </IconButton>
        </div>
      </div>

      <form onSubmit={submitJump} className="flex items-center gap-2 border-b border-fg/[0.08] px-3 py-2">
        <label className="sr-only" htmlFor="review-jump">
          {m.review.moves.jump}
        </label>
        <input
          id="review-jump"
          value={jump}
          onChange={(event) => setJump(event.target.value)}
          placeholder={m.review.moves.jumpPlaceholder}
          dir={jump === '' ? undefined : 'ltr'}
          className="min-w-0 flex-1 h-9 rounded-sm bg-fg/[0.05] px-3 text-sm placeholder:text-fg-subtle max-lg:h-11 max-lg:text-base"
        />
        <button type="submit" aria-label={m.review.moves.jump} title={m.review.moves.jump} className="grid size-9 shrink-0 place-items-center rounded-sm text-fg-muted transition-colors hover:bg-fg/[0.07] hover:text-fg max-lg:size-11">
          <SmoothIcon icon={ArrowRight} className="size-4 rtl:rotate-180" />
        </button>
        {position.onMain && <ShowBestMovesToggle />}
      </form>
      {notice !== null && (
        <p role="status" className="px-3 pt-2 text-xs text-warning">
          {notice}
        </p>
      )}

      <VariationMoveList store={chess} badgeFor={badgeFor} className="max-h-72 min-h-32 lg:max-h-none lg:flex-1" />
      <div className="glass-bar border-t p-3 lg:sticky lg:bottom-0">
        <button type="button" onClick={() => actions.setView('summary')} className="h-11 w-full rounded-md bg-fg/[0.08] text-sm font-semibold transition-colors hover:bg-fg/[0.14]">
          {m.review.moves.returnToSummary}
        </button>
      </div>
    </div>
  )
}
