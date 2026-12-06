/**
 * Game review data model. Everything here is derived from real engine output; nothing is
 * simulated. Scores are WHITE-perspective (see engine/score.ts) unless a name says "mover".
 */
import type { Color } from '@/chess'
import type { WhiteScore } from '@/engine/engine.types'
import type { EngineQuality, UnclassifiedReason } from '@/training/move-classification.types'

/** Display order of the summary table (top to bottom). */
export const REVIEW_CATEGORIES = [
  'brilliant',
  'great',
  'book',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
] as const

export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number]
export type MoveCategory = ReviewCategory | 'unclassified'

/** Bump whenever classification or accuracy rules change: invalidates cached reviews. */
export const CLASSIFICATION_ALGORITHM_VERSION = 1

export interface ReviewCandidate {
  readonly uci: string
  readonly san: string | null
  /** White-perspective score of this candidate. */
  readonly score: WhiteScore
}

export interface ReviewedMove {
  /** 1-based ply (1 = White's first move). */
  readonly ply: number
  readonly color: Color
  readonly san: string
  readonly uci: string
  readonly from: string
  readonly to: string
  readonly moveNumber: number
  readonly fenBefore: string
  readonly fenAfter: string
  readonly category: MoveCategory
  /** Phase 5 engine verdict before the Phase 6 refinements (Book, Miss, Great, Brilliant). */
  readonly engineQuality: EngineQuality | null
  /** Why the move got this category (a plain, factual sentence built from the evidence). */
  readonly reason: string
  readonly unclassifiedReason: UnclassifiedReason | null
  /** Evaluation of the position before the move (best line), White perspective. */
  readonly evalBefore: WhiteScore | null
  /** Evaluation after the played move, White perspective. */
  readonly evalAfter: WhiteScore | null
  readonly cpLoss: number | null
  readonly bestUci: string | null
  readonly bestSan: string | null
  readonly bestLineSan: readonly string[]
  readonly playedLineSan: readonly string[]
  readonly candidates: readonly ReviewCandidate[]
  /** Only one legal move: no accuracy is earned or lost. */
  readonly forced: boolean
  readonly isBook: boolean
  readonly depth: number
}

export type CategoryCounts = Readonly<Record<ReviewCategory, number>>

export interface PlayerSummary {
  readonly counts: CategoryCounts
  readonly unclassified: number
  /** 0–100, or null when it cannot be computed reliably. */
  readonly accuracy: number | null
  readonly accuracyMoves: number
}

export interface ReviewSummary {
  readonly w: PlayerSummary
  readonly b: PlayerSummary
  /** Categories this build can assign. Unsupported ones must be shown as "not evaluated", not 0. */
  readonly supported: Readonly<Record<ReviewCategory, boolean>>
}

export interface ReviewEngineInfo {
  readonly name: string
  readonly buildLabel: string
  readonly buildId: string
  readonly threads: number | null
  readonly hashMb: number | null
}

export interface ReviewSettings {
  readonly depth: number
  readonly multiPv: number
}

export interface ReviewResult {
  readonly gameKey: string
  readonly contentHash: string
  readonly engine: ReviewEngineInfo
  readonly settings: ReviewSettings
  readonly algorithmVersion: number
  readonly createdAt: number
  readonly moves: readonly ReviewedMove[]
  /** Evaluation after k plies (index 0 = start position), White perspective. null = unavailable. */
  readonly evals: readonly (WhiteScore | null)[]
  readonly summary: ReviewSummary
}

export interface ReviewProgress {
  readonly completed: number
  readonly total: number
  /** Ply being analyzed right now (1-based) or null between plies. */
  readonly currentPly: number | null
  readonly currentSan: string | null
  readonly depth: number
}
