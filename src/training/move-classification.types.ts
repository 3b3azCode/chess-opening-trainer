/**
 * Move classification model: two INDEPENDENT dimensions.
 *
 * A. Repertoire (opening database + selected training context). Always available, synchronous.
 * B. Engine move quality (real Stockfish analysis). Asynchronous, optional, never invented.
 *
 * A move keeps both dimensions; the board shows one primary badge chosen by a documented
 * presentation policy (see move-classification.service.ts `primaryBadge`), and the feedback
 * panel shows both. Whether a training answer counts as correct is decided by the repertoire
 * verdict only, never by the engine.
 *
 * These are original project heuristics. They do not reproduce Chess.com's proprietary
 * classification algorithms.
 */
import type { Color, Square } from '@/chess'
import type { EngineBuildId } from '@/engine/engine.types'

// ------------------------------------------------------------- dimension A

export type RepertoireVerdict =
  /** The primary repertoire move of the selected context. */
  | 'repertoire-primary'
  /** An accepted alternative (other move order or plan) of the selected context. */
  | 'repertoire-alternative'
  /** Not a prepared edge, but it reaches a supported position of the selected context. */
  | 'transposition'
  /** A known book move (repertoire of another context, or a named opening position) outside the selection. */
  | 'book-outside-selection'
  /** A move the repertoire marks as a mistake for this side (illustrative trap content). */
  | 'known-mistake'
  /** Legal, but neither in the repertoire nor a known book position. Not a chess verdict. */
  | 'outside-repertoire'
  /** An opponent move played from the repertoire (shown as a book move). */
  | 'opponent-book'
  /** Rejected by the chess rules. Never recorded as a training attempt. */
  | 'illegal'

/** Verdicts that are known opening theory ("Book Move" badge candidates). */
export const BOOK_VERDICTS: ReadonlySet<RepertoireVerdict> = new Set([
  'repertoire-primary',
  'repertoire-alternative',
  'transposition',
  'book-outside-selection',
  'opponent-book',
])

/** Verdicts that count as a correct training answer. */
export const ACCEPTED_VERDICTS: ReadonlySet<RepertoireVerdict> = new Set([
  'repertoire-primary',
  'repertoire-alternative',
  'transposition',
])

// ------------------------------------------------------------- dimension B

/** Engine quality categories. great / brilliant / missed-win are reserved and never assigned in Phase 5. */
export type EngineQuality =
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'great'
  | 'brilliant'
  | 'missed-win'

export type EngineClassificationStatus =
  /** Analysis requested and not finished yet. */
  | 'pending'
  /** Classified from real analysis (quality + evidence set). */
  | 'classified'
  /** Analysis ran but was insufficient or inconsistent: no quality is claimed. */
  | 'unclassified'
  /** Engine feedback is off or the engine is unavailable: no analysis was attempted. */
  | 'unavailable'

/** Evaluation from the MOVING side's point of view. Mates are never converted to centipawns. */
export type MoverScore =
  | { readonly kind: 'cp'; readonly cp: number }
  /** moves > 0: the mover mates in `moves`. moves < 0: the mover gets mated in |moves|. 0: mate on the board, mover won. */
  | { readonly kind: 'mate'; readonly moves: number }

export type MateTransition =
  | 'none'
  /** Mover had a forced mate and still has one (distance may change). */
  | 'mate-kept'
  /** Mover had a forced mate and the played move loses it. */
  | 'mate-missed'
  /** Mover had a forced mate and now gets mated. */
  | 'mate-reversed'
  /** No forced mate before, mover now has one. */
  | 'mate-found'
  /** No forced mate against the mover before, now there is one. */
  | 'mate-allowed'
  /** Mover was being mated and still is (distance may change). */
  | 'mated-still'
  /** The move delivers checkmate. */
  | 'checkmate-delivered'

export type UnclassifiedReason =
  | 'insufficient-depth'
  | 'inconsistent'
  | 'incomplete'
  | 'no-baseline'
  | 'engine-error'
  | 'timeout'
  | 'cancelled'

export interface SearchSettings {
  readonly depth: number
  readonly multiPv: number
}

export interface EvidenceCandidate {
  readonly uci: string
  readonly san: string | null
  readonly score: MoverScore
}

export interface EngineEvidence {
  readonly engineName: string
  readonly buildId: EngineBuildId | null
  readonly settings: SearchSettings
  /** Depth actually reached by the baseline search. */
  readonly baselineDepth: number
  /** Depth actually reached for the played move (same search when it was a baseline line). */
  readonly playedDepth: number
  readonly baseline: MoverScore
  readonly played: MoverScore
  readonly bestMoveUci: string | null
  readonly bestMoveSan: string | null
  /** Principal variation of the best line, in SAN (verified engine output). */
  readonly bestLineSan: readonly string[]
  /** Principal variation after the played move, in SAN, when known. */
  readonly playedLineSan: readonly string[]
  /** Centipawn loss (>= 0), only when both scores are centipawns. */
  readonly cpLoss: number | null
  readonly mateTransition: MateTransition
  /** Top MultiPV lines of the baseline search (mover's view), best first. Optional: older records lack it. */
  readonly candidates?: readonly EvidenceCandidate[]
  /** How the played move was evaluated. */
  readonly method: 'baseline-line' | 'searchmoves' | 'terminal'
}

export interface EngineClassification {
  readonly status: EngineClassificationStatus
  readonly quality: EngineQuality | null
  readonly evidence: EngineEvidence | null
  readonly reason: UnclassifiedReason | null
}

// ------------------------------------------------------------- full record

export interface ClassifiedMove {
  readonly sessionId: string
  readonly attemptId: string
  /** Canonical opening key of the position BEFORE the move. */
  readonly positionKey: string
  readonly color: Color
  readonly san: string
  readonly uci: string
  readonly from: Square
  readonly to: Square
  readonly repertoire: RepertoireVerdict
  readonly engine: EngineClassification
  /** True for a move committed to the game timeline; false for a rejected training attempt. */
  readonly committed: boolean
}

/** Board / history badge kinds (one per move, chosen by the presentation policy). */
export type BadgeKind =
  | 'book'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'great'
  | 'brilliant'
  | 'missed-win'
  | 'miss'
  | 'opening-mistake'
  | 'unclassified'
  | 'pending'
