import { useState } from 'react'
import type { StoreApi } from 'zustand/vanilla'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { MoveClassificationOverlay } from '@/components/training/MoveClassificationOverlay'
import type { SummaryActions } from '@/components/training/SessionSummary'
import { TrainingPanel } from '@/components/training/TrainingPanel'
import { BoardNavBar } from '@/components/workspace/BoardNavBar'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { useI18n } from '@/i18n'
import { engineStore } from '@/stores/engine.store'
import { getRepertoire } from '@/openings/repertoire.registry'
import { sessionReviewItems } from '@/training/session-summary.service'
import { acceptsPlayerMove } from '@/training/training.state-machine'
import type { TrainingSession } from '@/training/training.session'
import type { TrainingConfig } from '@/training/training.types'
import type { ChessStore } from '@/stores/chess.store'
import { createExplorationStore } from './exploration'
import { ExplorationView } from './ExplorationView'
import { boardBadge } from './trainingView'
import { useTrainingController, useTrainingState } from './useTrainingSession'
import type { TrainingController } from './useTrainingSession'

export interface SessionCallbacks {
  /** Same configuration, fresh session. */
  onRetry: () => void
  /** Start a mistake review of the finished session (null when the page offers none). */
  onReview: ((session: TrainingSession) => void) | null
  /** Learn: practice the lesson's variation. */
  onPracticeVariation: ((variationId: string) => void) | null
  onAnother: () => void
  onAnalysis: (pgn: string) => void
  onSetup: () => void
}

interface TrainingSessionViewProps extends SessionCallbacks {
  config: TrainingConfig
  /** Changing it restarts the session with the same configuration. */
  runKey: number
}

/**
 * One running training session: board (moves go through the session), classification badge
 * overlay, and the training panel. Stockfish is always on (evaluation bar, classification);
 * best-move recommendations are a separate presentation setting, hidden by default in Practice.
 */
export function TrainingSessionView({ config, runKey, ...callbacks }: TrainingSessionViewProps) {
  const controller = useTrainingController(config, runKey)
  if (controller === null) return null
  return <TrainingScreen key={controller.session.getState().sessionId} controller={controller} callbacks={callbacks} />
}

/** The board and panel of a running session (exported for tests). */
export function TrainingScreen({ controller, callbacks }: { controller: TrainingController; callbacks: SessionCallbacks }) {
  const { m } = useI18n()
  const { session, store } = controller
  const state = useTrainingState(session)
  const [exploration, setExploration] = useState<StoreApi<ChessStore> | null>(null)
  useBoardShortcuts(store, exploration === null)
  const { cursor, isLive, turn, orientation } = useStore(
    store,
    useShallow((s) => ({ cursor: s.snapshot.cursor, isLive: s.snapshot.isLive, turn: s.snapshot.turn, orientation: s.orientation })),
  )
  const repertoire = getRepertoire(state.config.openingId)
  if (repertoire === null) return null

  // Exploration: the session stays paused (opponent timer cancelled, nothing scored) while a
  // separate branching board is used; returning resumes the session exactly where it stopped.
  const explore = (): void => {
    session.pause()
    setExploration(createExplorationStore(store))
  }
  const returnToSession = (): void => {
    setExploration(null)
    engineStore.getState().connect(store)
    session.resume()
  }
  if (exploration !== null) return <ExplorationView store={exploration} onReturn={returnToSession} />

  const interactive = acceptsPlayerMove(state.phase) && isLive && turn === state.config.side
  const badge = boardBadge(state, cursor, m)
  const reviewable = sessionReviewItems(state).length

  const summaryActions: SummaryActions = {
    onRetry: callbacks.onRetry,
    onReview: callbacks.onReview === null || reviewable === 0 ? null : () => callbacks.onReview!(session),
    reviewCount: reviewable,
    onPracticeThis:
      callbacks.onPracticeVariation === null || state.targetLine === null
        ? null
        : () => callbacks.onPracticeVariation!(state.targetLine!.variationId),
    onAnother: callbacks.onAnother,
    onAnalysis: () => callbacks.onAnalysis(session.chess.exportPgn()),
  }

  return (
    <ChessWorkspace
      store={store}
      engine={engineStore}
      boardInteractive={interactive}
      mobileControls={<BoardNavBar store={store} />}
      swipeNavigation
      boardOverlay={
        badge === null ? null : (
          <MoveClassificationOverlay square={badge.square} orientation={orientation} kind={badge.kind} label={badge.label} attempt={badge.attempt} />
        )
      }
      panel={
        <TrainingPanel
          session={session}
          state={state}
          store={store}
          repertoire={repertoire}
          summaryActions={summaryActions}
          saved={state.phase === 'completed' && controller.wasSaved()}
          onSetup={callbacks.onSetup}
          onExplore={explore}
        />
      }
    />
  )
}
