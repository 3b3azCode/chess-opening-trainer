import { ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { Color } from '@/chess'
import { useI18n } from '@/i18n'
import { matchingMoves } from '@/review/review.metrics'
import { reviewStore, useReviewStore } from '@/review/review.store'
import { useTimelinePosition } from '@/features/review/reviewView'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { ClassificationTable } from './ClassificationTable'
import { EvalGraph } from './EvalGraph'
import { KeyMoments } from './KeyMoments'

export function ReviewSummary() {
  const { m } = useI18n()
  const { result, game, perspective, selection, fromCache, chess } = useReviewStore(
    useShallow((s) => ({ result: s.result, game: s.game, perspective: s.perspective, selection: s.selection, fromCache: s.fromCache, chess: s.chess })),
  )
  const position = useTimelinePosition(chess ?? fallbackChess)
  if (result === null || game === null) return null
  const actions = reviewStore.getState()
  const opponentColor: Color = perspective === 'w' ? 'b' : 'w'
  const player = (color: Color) => (color === 'w' ? game.white : game.black)
  const matches = selection === null ? [] : matchingMoves(result.moves, selection.color, selection.category)
  const unclassified = result.summary.w.unclassified + result.summary.b.unclassified

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" data-testid="review-summary">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 lg:pb-24">
        <div className="glass-card p-3 pt-4">
          <ClassificationTable
            summary={result.summary}
            reviewed={{ color: perspective, player: player(perspective) }}
            opponent={{ color: opponentColor, player: player(opponentColor) }}
            selection={selection}
            onSelect={(color, category) => actions.selectCategory(color, category)}
            result={
              <>
                <span className="block text-2xl font-semibold tabular-nums">
                  <bdi dir="ltr">{game.result.replace('1/2-1/2', '½–½').replace('-', '–')}</bdi>
                </span>
                {game.termination !== null && <span className="block text-xs text-fg-muted">{game.termination}</span>}
              </>
            }
          />
        </div>

        <div className="glass-card p-3">
          <EvalGraph evals={result.evals} moves={result.moves} currentPly={position.ply} inVariation={!position.onMain} onSelect={(ply) => actions.goToOriginalPly(ply)} />
          <KeyMoments
          result={result}
          onOpen={(ply) => {
            reviewStore.setState({ view: 'moves' })
            actions.goToOriginalPly(ply)
          }}
        />
        </div>

        {unclassified > 0 && <p className="px-1 text-xs text-fg-subtle">{m.review.summary.unclassifiedNote(unclassified)}</p>}
        <div className="relative px-1 text-xs text-fg-subtle">
          <details className="group">
            <summary className="flex min-h-8 w-fit cursor-pointer list-none items-center gap-1 hover:text-fg max-lg:min-h-11 [&::-webkit-details-marker]:hidden">
              <SmoothIcon icon={ChevronRight} className="size-3.5 transition-transform group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90" />
              {m.review.summary.accuracyHow}
            </summary>
            <p className="pb-2 leading-relaxed">{m.review.summary.accuracyNote}</p>
            <p className="pb-2">
              {m.review.summary.engineLine(result.engine.name.replace(/^(Stockfish [\d.]+).*/, '$1'), result.settings.depth)}
              {fromCache && ` · ${m.review.summary.savedBadge}`}
            </p>
          </details>
          <button type="button" title={m.review.summary.reanalyzeTitle} onClick={() => void actions.reanalyze()} className="absolute end-1 top-0 flex min-h-8 items-center gap-1.5 rounded-sm px-2 font-semibold text-fg-muted transition-colors hover:bg-fg/[0.07] hover:text-fg max-lg:min-h-11">
            <SmoothIcon icon={RefreshCw} className="size-3.5" />
            {m.review.summary.reanalyze}
          </button>
        </div>
      </div>

      {/* Wide screens: frosted bar over the scrolling list. Below lg it comes first, so it stays next to the board. */}
      <div className="glass-bar space-y-2 p-3 max-lg:order-first max-lg:border-b lg:absolute lg:inset-x-0 lg:bottom-0 lg:border-t">
        {selection !== null && matches.length > 0 && (
          <div className="flex items-center gap-1" data-testid="selection-bar">
            <BarButton label={m.review.summary.previousMatch} onClick={() => actions.stepMatching(-1)}>
              <SmoothIcon icon={ChevronLeft} className="size-4.5 rtl:rotate-180" />
            </BarButton>
            <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold" aria-live="polite" data-testid="selection-counter">
              {m.review.summary.selected(m.review.summary.categories[selection.category], player(selection.color).username)} ·{' '}
              {m.review.summary.matchCounter(selection.index + 1, matches.length)}
            </p>
            <BarButton label={m.review.summary.nextMatch} onClick={() => actions.stepMatching(1)}>
              <SmoothIcon icon={ChevronRight} className="size-4.5 rtl:rotate-180" />
            </BarButton>
            <BarButton label={m.review.summary.clearSelection} onClick={() => actions.clearSelection()}>
              <SmoothIcon icon={X} className="size-4.5" />
            </BarButton>
          </div>
        )}
        <button data-magnetic type="button" onClick={() => actions.startMoveReview()} className="h-12 w-full rounded-md bg-accent text-base font-semibold text-on-accent transition-colors hover:bg-accent-hover active:scale-[0.99]" data-testid="start-review">
          {m.review.summary.startReview}
        </button>
      </div>
    </div>
  )
}

function BarButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-9 shrink-0 place-items-center rounded-sm text-fg-muted transition-colors hover:bg-fg/10 hover:text-fg max-lg:size-11">
      {children}
    </button>
  )
}

// A harmless timeline for the (never rendered) moment before a game is open.
import { createChessStore } from '@/stores/chess.store'
const fallbackChess = createChessStore()
