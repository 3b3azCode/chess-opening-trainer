/**
 * Classifies the moves a user plays in an analysis board (free analysis, review variations,
 * training exploration) with real Stockfish, on the low-contention 'classify' scheduler client.
 * Results are stored against stable move-tree NODE ids, never against move numbers or squares, so
 * badges follow the right move through navigation, variation switches and deletions, and stay
 * separate from the original game's review classifications.
 */
import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'
import type { EngineClient } from '@/engine/engine.scheduler'
import type { WhiteScore } from '@/engine/engine.types'
import { countLegalMoves } from '@/chess'
import { EngineMoveClassifier } from '@/training/engine-classifier'
import type { ChessStore } from '@/stores/chess.store'
import { classifyReviewMove, isRecaptureOf } from './review.classification'
import { moverToWhite } from './review.pipeline'
import type { MoveCategory } from './review.types'

export interface TrackedMove {
  readonly status: 'pending' | 'done'
  readonly category: MoveCategory
  readonly reason: string
  readonly evalBefore: WhiteScore | null
  readonly evalAfter: WhiteScore | null
  readonly cpLoss: number | null
  readonly bestSan: string | null
  readonly bestLineSan: readonly string[]
}

export interface TrackerState {
  readonly byNode: Readonly<Record<string, TrackedMove>>
}

export interface ClassificationTracker {
  readonly store: StoreApi<TrackerState>
  dispose(): void
}

export interface TrackerOptions {
  readonly chess: StoreApi<ChessStore>
  readonly client: EngineClient
  readonly isBook?: ((fen: string) => boolean) | null
  readonly depth?: number
}

export function createClassificationTracker(options: TrackerOptions): ClassificationTracker {
  const { chess, client } = options
  const classifier = new EngineMoveClassifier(client, { ...(options.depth === undefined ? {} : { depth: options.depth }) })
  const store = createStore<TrackerState>()(() => ({ byNode: {} }))
  const losses = new Map<string, number | null>()
  let disposed = false
  let lastSeq = chess.getState().lastCommit?.seq ?? 0

  const set = (nodeId: string, value: TrackedMove): void => {
    if (disposed) return
    store.setState((state) => ({ byNode: { ...state.byNode, [nodeId]: value } }))
  }

  const unsubscribe = chess.subscribe((state) => {
    const commit = state.lastCommit
    if (commit === null || commit.seq === lastSeq) return
    lastSeq = commit.seq
    const snapshot = state.snapshot
    const index = snapshot.nodeIds.indexOf(commit.nodeId)
    const record = index === -1 ? undefined : snapshot.moves[index]
    if (record === undefined) return
    const nodeId = commit.nodeId
    const parentId = chess.getState().getTree().nodes.get(nodeId)?.parentId ?? null
    const parentRecord = index > 0 ? snapshot.moves[index - 1] : undefined
    set(nodeId, { status: 'pending', category: 'unclassified', reason: 'Analyzing…', evalBefore: null, evalAfter: null, cpLoss: null, bestSan: null, bestLineSan: [] })
    classifier.classify(
      {
        position: { startFen: snapshot.startFen, history: snapshot.moves.slice(0, index).map((move) => move.uci), fen: record.fenBefore },
        uci: record.uci,
        fenAfter: record.fenAfter,
      },
      (engine) => {
        if (disposed) return
        // A node deleted while it was being analyzed must not reappear.
        if (!chess.getState().getTree().nodes.has(nodeId)) return
        if (engine.status === 'unclassified' && engine.reason === 'cancelled') return
        const evidence = engine.evidence
        const parent = parentId === null ? undefined : store.getState().byNode[parentId]
        const usable = engine.status === 'classified' && evidence !== null
        const second = evidence?.candidates?.[1]
        const verdict = classifyReviewMove({
          mover: record.color,
          rating: null,
          uci: record.uci,
          fenBefore: record.fenBefore,
          legalMoveCount: countLegalMoves(record.fenBefore),
          bookAfter: options.isBook?.(record.fenAfter) ?? false,
          best: usable ? moverToWhite(evidence.baseline, record.color) : null,
          bestUci: evidence?.bestMoveUci ?? null,
          played: usable ? moverToWhite(evidence.played, record.color) : null,
          // MultiPV 3 lines of the live classifier: the second line is real evidence for Great.
          second: usable && second !== undefined ? moverToWhite(second.score, record.color) : null,
          previousOpponentLoss: parentId === null ? null : (losses.get(parentId) ?? null),
          beforeOpponentMove: parent?.evalBefore ?? null,
          isRecapture: parentRecord !== undefined && isRecaptureOf(parentRecord, record),
        })
        losses.set(nodeId, verdict.epLoss)
        set(nodeId, {
          status: 'done',
          category: verdict.category,
          reason: verdict.reason,
          evalBefore: evidence === null ? null : moverToWhite(evidence.baseline, record.color),
          evalAfter: evidence === null ? null : moverToWhite(evidence.played, record.color),
          cpLoss: evidence?.cpLoss ?? null,
          bestSan: evidence?.bestMoveSan ?? null,
          bestLineSan: evidence?.bestLineSan ?? [],
        })
      },
    )
  })

  return {
    store,
    dispose() {
      disposed = true
      unsubscribe()
      classifier.dispose()
      client.dispose()
    },
  }
}
