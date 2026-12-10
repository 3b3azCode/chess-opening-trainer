/**
 * Training domain types (framework-free: no React, no Zustand, no DOM).
 *
 * Responsibilities:
 * - ChessService: rules, timeline, SAN/UCI, FEN/PGN (one instance per session).
 * - RepertoireService (+ TrainingGraph): which moves are expected / prepared in the selected scope.
 * - TrainingSession: progression, validation, opponent replies, hints, attempts, completion.
 * - EngineMoveClassifier: asynchronous Stockfish move quality, never decides correctness.
 */
import type { Color, PieceSymbol, Square } from '@/chess'
import type { LineRecord, MoveNote } from '@/openings/opening.types'
import type { ClassifiedMove, RepertoireVerdict } from './move-classification.types'

/** learn: guided lesson. guided: practice with hints. drill: recall, no hints. review: mistake review. */
export type TrainingMode = 'learn' | 'guided' | 'drill' | 'review'

/**
 * fixed: follow one teaching line. random: uniform among prepared replies, preferring branches
 * not yet completed this session. weighted: project training weights (NOT popularity).
 * weakness: prefer branches where the user made mistakes this session.
 */
export type OpponentStrategyId = 'fixed' | 'random' | 'weighted' | 'weakness'

export type ScopeSelection =
  | { readonly kind: 'all' }
  | { readonly kind: 'variation'; readonly variationId: string }
  | { readonly kind: 'variations'; readonly variationIds: readonly string[] }
  | { readonly kind: 'category'; readonly categoryId: string }

export type SessionLength =
  | { readonly kind: 'rounds'; readonly count: number }
  /** Every distinct terminal position of the scope once (mixed-variation set). */
  | { readonly kind: 'all-lines' }

export type StartPosition = 'standard' | 'variation-start'

/**
 * Where the positions of a review session came from: the mistakes of the session just played,
 * the Smart Practice queue or the Mistake Review queue (both from long-term progress, Phase 7).
 */
export type ReviewSource = 'session' | 'smart' | 'mistakes'

/** A position to replay in review mode: reconstructed from data, never from a mutated board. */
export interface ReviewItem {
  readonly startFen: string
  /** UCI moves from startFen to the reviewed position. */
  readonly history: readonly string[]
  /** Scope the position was trained in (validation context). */
  readonly variationIds: readonly string[]
  /** Moves that were accepted there (for reference; validation is recomputed). */
  readonly expectedSan: readonly string[]
}

export interface TrainingConfig {
  readonly openingId: string
  readonly mode: TrainingMode
  readonly scope: ScopeSelection
  readonly side: Color
  readonly strategy: OpponentStrategyId
  readonly length: SessionLength
  readonly startFrom: StartPosition
  readonly hintsEnabled: boolean
  /** Include trap lines (opponent mistakes and their refutations) in opponent choices. */
  readonly includeTraps: boolean
  readonly opponentDelayMs: number
  /** Show the board badge and history badges. */
  readonly showBadges: boolean
  /** Ask Stockfish to classify the user's moves (asynchronous, never blocks training). */
  readonly engineFeedback: boolean
  /** Learn / fixed strategy: the teaching line to follow (defaults to the scope's principal line). */
  readonly lineId?: string
  /** Review mode only. */
  readonly reviewItems?: readonly ReviewItem[]
  /** Review mode only: origin of the review items (labels and progress records). */
  readonly reviewSource?: ReviewSource
  /** Optional training weights by edge id (weighted strategy). Not popularity data. */
  readonly weights?: Readonly<Record<string, number>>
  /** Seed for reproducible random choices (tests). */
  readonly seed?: number
}

// ------------------------------------------------------------- state machine

export type TrainingPhase =
  | 'idle'
  | 'initializing'
  | 'awaiting-move'
  /** An attempt was not accepted (or needs a decision): feedback shown, the user may retry. */
  | 'feedback'
  | 'opponent-thinking'
  | 'round-complete'
  | 'paused'
  | 'completed'
  | 'error'

// ------------------------------------------------------------- records

export interface AttemptRecord {
  readonly attemptId: string
  readonly visitId: string
  readonly uci: string
  readonly san: string
  readonly from: Square
  readonly to: Square
  readonly verdict: RepertoireVerdict
  readonly accepted: boolean
  /** Committed to the timeline (accepted practice moves; learn alternatives only after "follow"). */
  readonly committed: boolean
  /** Highest hint level shown before this attempt (0 = none). */
  readonly hintLevel: number
  readonly at: number
}

export type PositionOutcome =
  /** Answered correctly on the first attempt without hints. */
  | 'first-try'
  /** Correct after at least one wrong attempt (no hint). */
  | 'after-retry'
  /** Correct after using a hint (levels 1 to 3). */
  | 'hinted'
  /** The answer was revealed (level 4) or demonstrated. */
  | 'revealed'
  /** Not answered (session ended). */
  | 'unresolved'

/** One trainee decision position within a round. */
export interface PositionRecord {
  readonly visitId: string
  readonly round: number
  /** Index of the move in the session timeline that answers this position (ply, 0-based). */
  readonly ply: number
  readonly startFen: string
  /** UCI moves from startFen to this position. */
  readonly history: readonly string[]
  readonly fen: string
  readonly key: string
  readonly expectedSan: readonly string[]
  readonly variationIds: readonly string[]
  readonly attemptIds: readonly string[]
  readonly hintLevel: number
  readonly hintsUsed: number
  readonly revealed: boolean
  readonly outcome: PositionOutcome
}

export type RoundEnd =
  /** A repertoire endpoint of the scope was reached. */
  | 'endpoint'
  /** No prepared continuation and no declared endpoint: incomplete data, NOT a success. */
  | 'no-continuation'
  /** A review position was answered. */
  | 'review-solved'
  /** The session ended before the round finished. */
  | 'abandoned'

export interface RoundResult {
  readonly round: number
  readonly end: RoundEnd
  readonly endKey: string
  readonly endpointLineIds: readonly string[]
  readonly variationIds: readonly string[]
}

export type CompletionReason = 'length-reached' | 'all-lines' | 'lesson-end' | 'review-done' | 'user-ended'

// ------------------------------------------------------------- feedback / hints

export type Feedback =
  | { readonly kind: 'correct'; readonly attemptId: string; readonly san: string; readonly note: MoveNote | null; readonly independent: boolean }
  | {
      readonly kind: 'alternative'
      readonly attemptId: string
      readonly san: string
      readonly note: MoveNote | null
      /** The main move of the context (for comparison). */
      readonly mainSan: string | null
      /** false in Learn mode until the user chooses to follow it. */
      readonly committed: boolean
    }
  | { readonly kind: 'transposition'; readonly attemptId: string; readonly san: string; readonly variationIds: readonly string[] }
  | {
      readonly kind: 'outside-selection'
      readonly attemptId: string
      readonly san: string
      readonly note: MoveNote | null
      /** Variations of the opening (outside the selection) that contain the move; empty for other book moves. */
      readonly variationIds: readonly string[]
    }
  | { readonly kind: 'known-mistake'; readonly attemptId: string; readonly san: string; readonly note: MoveNote | null }
  | { readonly kind: 'outside-repertoire'; readonly attemptId: string; readonly san: string }
  | { readonly kind: 'revealed'; readonly san: string; readonly note: MoveNote | null }
  | { readonly kind: 'demonstrated'; readonly san: string; readonly note: MoveNote | null }

export type HintContent =
  | {
      readonly level: 1
      /** Where the clue comes from: authored notes or the variation's strategic themes. */
      readonly source: 'opponent-threat' | 'plan' | 'opponent-note' | 'themes'
      readonly note: MoveNote | null
      readonly variationId: string | null
      readonly themes: readonly string[]
    }
  | {
      readonly level: 2
      readonly piece: PieceSymbol
      readonly isCastle: boolean
      readonly isCapture: boolean
      readonly givesCheck: boolean
      readonly motifs: readonly string[]
      readonly note: MoveNote | null
    }
  | { readonly level: 3; readonly from: Square; readonly to: Square }
  | { readonly level: 4; readonly san: string; readonly uci: string; readonly from: Square; readonly to: Square; readonly note: MoveNote | null }

export interface HintState {
  readonly visitId: string
  readonly level: number
  readonly content: readonly HintContent[]
}

/** A move the user may play here, with its teaching content (Learn panel, reveal). */
export interface TeachingMove {
  readonly uci: string
  readonly san: string
  readonly from: Square
  readonly to: Square
  readonly role: 'primary' | 'alternative'
  readonly note: MoveNote | null
  readonly variationIds: readonly string[]
  readonly lineIds: readonly string[]
}

/** The current trainee decision (what the panel needs; Practice hides `teaching` until revealed). */
export interface DecisionView {
  readonly visitId: string
  readonly ply: number
  readonly key: string
  readonly fen: string
  /** Recommended move of the context (the teaching line's move when following a line). */
  readonly recommended: TeachingMove
  /** Every accepted move here (recommended first). */
  readonly accepted: readonly TeachingMove[]
  /** Note of the opponent move that led here (Learn: threats and ideas). */
  readonly opponentNote: MoveNote | null
  readonly opponentSan: string | null
}

export interface LessonProgress {
  /** User decisions answered on the teaching line so far. */
  readonly step: number
  /** User decisions on the teaching line in total. */
  readonly total: number
}

/** The latest rejected attempt, shown as a transient marker (never part of the timeline). */
export interface RejectedAttemptView {
  readonly attemptId: string
  readonly from: Square
  readonly to: Square
  readonly san: string
}

export interface TrainingState {
  readonly sessionId: string
  readonly config: TrainingConfig
  readonly phase: TrainingPhase
  /** Phase to return to after a pause. */
  readonly resumePhase: TrainingPhase | null
  readonly round: number
  readonly targetRounds: number | null
  readonly rounds: readonly RoundResult[]
  readonly decision: DecisionView | null
  readonly feedback: Feedback | null
  readonly hint: HintState | null
  readonly rejected: RejectedAttemptView | null
  /** Classification of every committed move, by timeline index. */
  readonly moves: readonly (ClassifiedMove | null)[]
  /** Classifications of rejected attempts, by attempt id. */
  readonly attemptClassifications: Readonly<Record<string, ClassifiedMove>>
  readonly attempts: readonly AttemptRecord[]
  readonly positions: readonly PositionRecord[]
  /** Learn / fixed: the line being followed (null when walking the scope freely). */
  readonly targetLine: LineRecord | null
  readonly lesson: LessonProgress | null
  /** Moves auto-played to reach the start of the trained part (context for intermediate starts). */
  readonly prefixPlies: number
  readonly startedAt: number
  readonly endedAt: number | null
  readonly pausedMs: number
  readonly completion: CompletionReason | null
  readonly error: string | null
}
