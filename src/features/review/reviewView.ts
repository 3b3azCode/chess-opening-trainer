import { useRef, useSyncExternalStore } from 'react'
import type { StoreApi } from 'zustand/vanilla'
import type { ChessStore } from '@/stores/chess.store'
import type { WhiteScore } from '@/engine/engine.types'
import { formatScore } from '@/engine'
import { mainLineNodeIds } from '@/review/review.store'
import type { ReviewedMove, ReviewResult } from '@/review/review.types'
import { CLASSIFICATION_BADGES } from '@/themes/classification'
import { badgeKindOf } from '@/review/badges'
import type { MoveCategory } from '@/review/review.types'

/** Where the displayed position sits relative to the ORIGINAL game. */
export interface TimelinePosition {
  /** Plies of the original game before/at this position (0 = start). */
  readonly ply: number
  /** true: the displayed position is an original-game position; false: inside a variation. */
  readonly onMain: boolean
  /** In a variation: the original ply it branches from. */
  readonly branchPly: number
  readonly nodeId: string
}

export function timelinePosition(chess: StoreApi<ChessStore>): TimelinePosition {
  const state = chess.getState()
  const snapshot = state.snapshot
  const ids = mainLineNodeIds(chess)
  const index = ids.indexOf(snapshot.nodeId)
  if (index !== -1 || snapshot.nodeId === state.getTree().rootId) {
    return { ply: index + 1, onMain: true, branchPly: index + 1, nodeId: snapshot.nodeId }
  }
  const tree = state.getTree()
  let id: string | null = snapshot.nodeId
  while (id !== null && !(tree.nodes.get(id)?.onMainLine ?? false)) id = tree.nodes.get(id)?.parentId ?? null
  const branchPly = id === null || id === tree.rootId ? 0 : ids.indexOf(id) + 1
  return { ply: branchPly, onMain: false, branchPly, nodeId: snapshot.nodeId }
}

/** Subscribes to the timeline position (re-renders only when it changes). */
export function useTimelinePosition(chess: StoreApi<ChessStore>): TimelinePosition {
  const cache = useRef<TimelinePosition | null>(null)
  return useSyncExternalStore(
    (listener) => chess.subscribe(listener),
    () => {
      const next = timelinePosition(chess)
      const previous = cache.current
      if (previous !== null && previous.ply === next.ply && previous.onMain === next.onMain && previous.nodeId === next.nodeId && previous.branchPly === next.branchPly) return previous
      cache.current = next
      return next
    },
  )
}

/** Review evaluation (White view) of the original position after `ply` plies, from the result or partial analysis. */
export function evalAtPly(result: ReviewResult | null, partial: readonly ReviewedMove[], ply: number): WhiteScore | null {
  if (result !== null) return result.evals[ply] ?? null
  const next = partial[ply]
  if (next !== undefined) return next.evalBefore
  return partial[ply - 1]?.evalAfter ?? null
}

export function moveAtPly(result: ReviewResult | null, partial: readonly ReviewedMove[], ply: number): ReviewedMove | null {
  if (ply <= 0) return null
  return (result?.moves ?? partial)[ply - 1] ?? null
}

export const scoreLabel = (score: WhiteScore | null): string => (score === null ? '—' : formatScore(score))

export function categoryColor(category: MoveCategory): string {
  return CLASSIFICATION_BADGES[badgeKindOf(category)].background
}

/** Centipawns for ordering/size comparisons only (mates are clamped to ±10000). null stays null. */
export function evalToCp(score: WhiteScore | null): number | null {
  if (score === null) return null
  if (score.kind === 'cp') return score.cp
  return score.winner === 'w' ? 10000 : -10000
}
