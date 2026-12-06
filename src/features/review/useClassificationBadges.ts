import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { MoveBadge } from '@/components/workspace/MoveHistory'
import { ENGINE_PRIORITY } from '@/engine'
import { useI18n } from '@/i18n'
import { loadBookLookup } from '@/review/book'
import { badgeKindOf } from '@/review/badges'
import { createClassificationTracker } from '@/review/classification-tracker'
import type { ClassificationTracker, TrackedMove } from '@/review/classification-tracker'
import type { ChessStore } from '@/stores/chess.store'
import { engineStore } from '@/stores/engine.store'

export interface ClassificationBadges {
  /** Badge for a move-tree node (history list), or null. */
  readonly badgeFor: (nodeId: string) => MoveBadge | null
  /** Tracked result of the displayed position's last move, with its destination square. */
  readonly current: { readonly move: TrackedMove; readonly square: string; readonly badge: MoveBadge } | null
}

/**
 * Classifies the moves the user plays on `chess` (free analysis, review variations) with real
 * Stockfish, keyed by node id. Moves of the loaded game itself are NOT classified here.
 */
export function useClassificationBadges(chess: StoreApi<ChessStore> | null): ClassificationBadges {
  const { m } = useI18n()
  const [tracker, setTracker] = useState<ClassificationTracker | null>(null)
  useEffect(() => {
    if (chess === null) return undefined
    let cancelled = false
    let created: ClassificationTracker | null = null
    void loadBookLookup()
      .catch(() => null)
      .then((isBook) => {
        if (cancelled) return
        created = createClassificationTracker({ chess, client: engineStore.getState().client('classify', ENGINE_PRIORITY.classify), isBook })
        setTracker(created)
      })
    return () => {
      cancelled = true
      created?.dispose()
      setTracker(null)
    }
  }, [chess])

  const byNode = useStore(tracker?.store ?? emptyStore, (s) => s.byNode)
  const snapshot = useStore(chess ?? emptyChess, (s) => s.snapshot)
  const toBadge = (tracked: TrackedMove): MoveBadge => ({
    kind: badgeKindOf(tracked.category, tracked.status === 'pending'),
    label: tracked.status === 'pending' ? m.review.moves.pending : m.review.summary.categories[tracked.category],
  })
  const badgeFor = (nodeId: string): MoveBadge | null => {
    const tracked = byNode[nodeId]
    return tracked === undefined ? null : toBadge(tracked)
  }
  const currentId = snapshot.nodeId
  const tracked = byNode[currentId]
  const record = snapshot.cursor > 0 ? snapshot.moves[snapshot.cursor - 1] : undefined
  const current = tracked !== undefined && record !== undefined ? { move: tracked, square: record.to, badge: toBadge(tracked) } : null
  return { badgeFor, current }
}

import { createStore } from 'zustand/vanilla'
import { createChessStore } from '@/stores/chess.store'
const emptyStore = createStore<{ byNode: Readonly<Record<string, TrackedMove>> }>()(() => ({ byNode: {} }))
const emptyChess = createChessStore()
