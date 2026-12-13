import { useEffect, useMemo, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { EvalBarState } from '@/components/analysis/EvalBar'
import { MoveClassificationOverlay } from '@/components/training/MoveClassificationOverlay'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import type { MoveBadge } from '@/components/workspace/MoveHistory'
import { useClassificationBadges } from '@/features/review/useClassificationBadges'
import { evalAtPly, moveAtPly, useTimelinePosition } from '@/features/review/reviewView'
import { BELOW_LG_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { useI18n } from '@/i18n'
import { badgeKindOf } from '@/review/badges'
import { reviewStore, useReviewStore } from '@/review/review.store'
import { engineStore } from '@/stores/engine.store'
import type { Color, Square } from '@/chess'
import type { StoreApi } from 'zustand/vanilla'
import type { ChessStore } from '@/stores/chess.store'
import { ReviewLoading } from './ReviewLoading'
import { ReviewMoves } from './ReviewMoves'
import { ReviewNavBar } from './ReviewNavBar'
import { ReviewPlayerBar } from './ReviewPlayerBar'
import { ReviewSummary } from './ReviewSummary'
import { useStore } from 'zustand'

interface Props {
  chess: StoreApi<ChessStore>
}

/** Board + right panel of one open review. The board's main line is the original game. */
export function ReviewWorkspace({ chess }: Props) {
  const { m } = useI18n()
  const { game, phase, result, partial, view, perspective, selection } = useReviewStore(
    useShallow((s) => ({ game: s.game, phase: s.phase, result: s.result, partial: s.partial, view: s.view, perspective: s.perspective, selection: s.selection })),
  )
  const position = useTimelinePosition(chess)
  const turn = useStore(chess, (s) => s.snapshot.turn)
  const isGameOver = useStore(chess, (s) => s.snapshot.status.isGameOver)
  const orientation = useStore(chess, (s) => s.orientation)
  const badges = useClassificationBadges(chess)
  useBoardShortcuts(chess, phase === 'ready' && view === 'moves')
  useEffect(() => engineStore.getState().connect(chess), [chess])

  // Below lg the page scrolls: opening the moves, or picking a kind of move, changes the board, so
  // bring the board back into view instead of leaving it above the screen.
  const belowLg = useMediaQuery(BELOW_LG_QUERY)
  const panelRef = useRef<HTMLDivElement>(null)
  const picked = selection === null ? null : `${selection.color} ${selection.category}`
  useEffect(() => {
    const page = panelRef.current?.closest('main')
    if (belowLg && page != null) page.scrollTop = 0
  }, [belowLg, view, picked])

  const evalBar: EvalBarState | null = useMemo(() => {
    if (!position.onMain) return null
    const score = evalAtPly(result, partial, position.ply)
    if (score === null) return { kind: 'pending' }
    return { kind: 'score', score, depth: result?.settings.depth ?? 0 }
  }, [position, result, partial])

  const original = moveAtPly(result, partial, position.ply)
  const badgeFor = (nodeId: string): MoveBadge | null => {
    const tree = chess.getState().getTree()
    const node = tree.nodes.get(nodeId)
    if (node === undefined) return null
    if (node.onMainLine && result !== null) {
      const index = chess.getState().snapshot.nodeIds.indexOf(nodeId)
      const move = index === -1 ? undefined : result.moves[index]
      return move === undefined ? null : { kind: badgeKindOf(move.category), label: m.review.summary.categories[move.category] }
    }
    return badges.badgeFor(nodeId)
  }

  let overlay: React.ReactNode = null
  if (position.onMain && original !== null) {
    overlay = <MoveClassificationOverlay square={original.to as Square} orientation={orientation} kind={badgeKindOf(original.category)} label={m.review.summary.categories[original.category]} />
  } else if (!position.onMain && badges.current !== null) {
    overlay = <MoveClassificationOverlay square={badges.current.square as Square} orientation={orientation} kind={badges.current.badge.kind} label={badges.current.badge.label} />
  }
  if (game === null) return null
  const ready = phase === 'ready' && result !== null
  const reviewedColor: Color = perspective
  return (
    <ChessWorkspace
      store={chess}
      engine={engineStore}
      boardInteractive={ready && view === 'moves'}
      boardOverlay={overlay}
      evalBarState={evalBar}
      panelClassName="glass-panel lg:w-[26rem] xl:w-[27rem]"
      mobileControls={ready && view === 'moves' ? <ReviewNavBar chess={chess} /> : undefined}
      renderPlayerBar={(color, captures) => (
        <ReviewPlayerBar color={color} player={color === 'w' ? game.white : game.black} turn={turn} reviewed={color === reviewedColor} isGameOver={isGameOver} captures={captures} />
      )}
      panel={
        <div ref={panelRef} className="flex min-h-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-fg/[0.08] py-2 ps-4 pe-2">
            <h1 className="text-base font-semibold">{m.review.game.review}</h1>
            <button type="button" onClick={() => reviewStore.getState().closeReview()} className="min-h-9 rounded-sm px-3 text-sm font-semibold text-fg-muted transition-colors hover:bg-fg/[0.07] hover:text-fg max-lg:min-h-11">
              {m.review.loading.back}
            </button>
          </header>
          {ready ? view === 'summary' ? <ReviewSummary /> : <ReviewMoves chess={chess} badgeFor={badgeFor} /> : <ReviewLoading />}
        </div>
      }
    />
  )
}
