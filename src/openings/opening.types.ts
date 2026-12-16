/**
 * Opening repertoire data model.
 *
 * AUTHORING types (OpeningDefinition, VariationDefinition, LineDefinition) describe curated
 * content as legal move sequences. The repertoire GRAPH (repertoire.graph.ts) is derived
 * from them by replaying every line with chess.js: positions become nodes keyed by their
 * canonical opening key (transpositions share a node), moves become edges.
 *
 * Classification (names / ECO codes from the lichess dataset) is a separate concern from
 * the curated repertoire: a classified position is not automatically a supported one.
 *
 * Node-compatible: only type imports.
 */
import type { Color } from '@/chess'
import type { AnnotationColor } from '@/types/annotation.types'
import type { OpeningPositionKey } from './position-key'

export type Difficulty = 'beginner' | 'intermediate' | 'advanced'

export type PlayingStyle = 'positional' | 'classical' | 'aggressive' | 'gambit' | 'tactical' | 'solid'

/**
 * Role of a move in the context of ONE variation (never a global "good/bad" verdict).
 * - primary: the repertoire move the learner should play here
 * - alternative: an accepted repertoire alternative (other move order, other plan)
 * - opponent: a supported opponent reply the repertoire prepares for
 * - illustrative: shown to explain an idea; not a repertoire recommendation
 * - mistake: a tempting move that is wrong in this position (either side)
 * - refutation: the move that punishes the preceding mistake
 */
export type MoveRole = 'primary' | 'alternative' | 'opponent' | 'illustrative' | 'mistake' | 'refutation'

/**
 * main: the coherent primary repertoire (at most one primary move per position across
 *       all main-track variations). aggressive: optional sharper choices.
 */
export type RepertoireTrack = 'main' | 'aggressive'

export type LineKind =
  /** The teaching line of the variation. */
  | 'principal'
  /** An alternative move of the training side inside the variation. */
  | 'alternative'
  /** A different opponent reply inside the variation. */
  | 'opponent-branch'
  /** A trap or an instructive mistake and how it is punished. */
  | 'trap'

export type EndpointKind =
  /** The opening goal of the line is reached (development done, plan clear). */
  | 'strategic-goal'
  /** A tactical point has been made (material won, mate, attack established). */
  | 'tactical-result'
  /** The game leaves the curated repertoire here. */
  | 'outside-repertoire'
  /** The line joins another supported variation. */
  | 'transposition'
  /** Theory continues, but this repertoire stops here on purpose. */
  | 'theory-limit'

export interface SourceReference {
  readonly id: string
  readonly title: string
  readonly url: string
  readonly license?: string
  /** What the source is used for in this project. */
  readonly usage: string
}

export type CategoryIcon = 'book' | 'rook' | 'landmark' | 'knight' | 'pawn' | 'compass'

/** Accent used by the UI for a category (cards, badges, icons). */
export type CategoryTone = 'green' | 'sky' | 'amber' | 'red' | 'orange' | 'violet'

export interface OpeningCategory {
  readonly id: string
  readonly name: string
  readonly description: string
  /** Icon shown next to the category name (drawn by src/components/openings/icons.ts). */
  readonly icon: CategoryIcon
  readonly tone: CategoryTone
}

/** Arrow "e2e4" or "e2e4:red"; square "f7" or "f7:red". Default color: green. */
export type ArrowSpec = string
export type SquareSpec = string

export interface MoveNoteDefinition {
  /** Why this move is played (or why it is a mistake), specific to the position. */
  readonly text: string
  /** What comes next for the side that just moved, or for the learner. */
  readonly plan?: string
  /** The concrete threat created or faced after this move. */
  readonly threat?: string
  /** A warning: the tempting error here and why it fails. */
  readonly warning?: string
  readonly motifs?: readonly string[]
  readonly arrows?: readonly ArrowSpec[]
  readonly squares?: readonly SquareSpec[]
}

export interface EndpointDefinition {
  readonly kind: EndpointKind
  readonly title: string
  readonly summary: string
  /** For kind "transposition": the variation this line joins. */
  readonly transposesTo?: string
}

/** Request a recorded engine check of the position after `label` (see scripts/verify-engine-claims.mjs). */
export interface EngineCheckRequest {
  readonly label: string
  /** The claim the engine check is meant to confirm or refute. */
  readonly claim: string
}

export interface LineDefinition {
  readonly id: string
  readonly name: string
  readonly kind: LineKind
  /** Numbered SAN from the opening start position, e.g. "1.e4 e5 2.Nf3 Nc6 3.Bc4". */
  readonly moves: string
  /** Role overrides keyed by move label ("4.c3", "4...Nf6"). */
  readonly roles?: Readonly<Record<string, MoveRole>>
  /** Notes keyed by move label. */
  readonly notes?: Readonly<Record<string, MoveNoteDefinition>>
  readonly endpoint: EndpointDefinition
  readonly engineChecks?: readonly EngineCheckRequest[]
  readonly sources?: readonly string[]
}

export interface VariationAlias {
  readonly name: string
  readonly sourceId: string
}

export interface VariationDefinition {
  readonly id: string
  readonly parentId: string | null
  readonly name: string
  readonly aliases?: readonly VariationAlias[]
  /** ECO code of the variation start position, as listed by the classification dataset. */
  readonly eco?: string
  /** Exact name of the start position in the classification dataset (verified by tests). */
  readonly classificationName?: string
  readonly category: string
  readonly track: RepertoireTrack
  /** Numbered SAN of the variation's defining position (canonical move order). */
  readonly startMoves: string
  /**
   * Other move orders that enter this variation (transpositions). Every line must start
   * with startMoves or with one of these.
   */
  readonly alternativeStarts?: readonly string[]
  readonly description: string
  readonly difficulty: Difficulty
  readonly styles: readonly PlayingStyle[]
  readonly strategicThemes: readonly string[]
  readonly tacticalThemes: readonly string[]
  readonly lines: readonly LineDefinition[]
}

/**
 * Country flag shown next to an opening's name, for openings named after a country
 * (Italian Game, Spanish Game, ...). Each code needs an SVG in components/openings/OpeningFlag.tsx
 * and a name under `flags` in both message catalogs.
 */
export type OpeningFlagCode = 'it'

export interface OpeningDefinition {
  readonly id: string
  readonly name: string
  /** Optional: only for openings whose name refers to a country. */
  readonly flag?: OpeningFlagCode
  readonly description: string
  /** Start FEN of all lines (the standard position for normal openings). */
  readonly startFen: string
  /** Numbered SAN that defines the opening itself (its root position). */
  readonly rootMoves: string
  readonly trainingSide: Color
  readonly eco: readonly string[]
  readonly difficulty: Difficulty
  readonly styles: readonly PlayingStyle[]
  readonly objectives: readonly string[]
  readonly strategicIdeas: readonly string[]
  readonly categories: readonly OpeningCategory[]
  readonly sources: readonly SourceReference[]
  readonly dataVersion: string
  readonly variations: readonly VariationDefinition[]
}

// ---------------------------------------------------------------------------
// Derived graph (runtime)
// ---------------------------------------------------------------------------

export interface MoveNote extends Omit<MoveNoteDefinition, 'arrows' | 'squares'> {
  readonly arrows: readonly { from: string; to: string; color: AnnotationColor }[]
  readonly squares: readonly { square: string; color: AnnotationColor }[]
  readonly lineId: string
  /** Move label of the note in its defining line ("4.c3"); with lineId it identifies the note. */
  readonly label: string
}

export interface EdgeMembership {
  readonly variationId: string
  readonly lineId: string
  readonly role: MoveRole
}

export interface MoveEdge {
  /** `${fromKey}|${uci}` */
  readonly id: string
  readonly from: OpeningPositionKey
  readonly to: OpeningPositionKey
  readonly uci: string
  readonly san: string
  readonly color: Color
  readonly memberships: readonly EdgeMembership[]
  /** Notes by variation id (branch-specific annotations). */
  readonly notes: ReadonlyMap<string, MoveNote>
}

export interface PositionNode {
  readonly key: OpeningPositionKey
  /** First FEN that reached this position (counters may differ for transpositions). */
  readonly fen: string
  readonly turn: Color
  /** Smallest ply at which any line reaches this position. */
  readonly ply: number
  /** True before the opening root (e.g. before 3.Bc4 for the Italian Game). */
  readonly isApproach: boolean
  readonly variationIds: ReadonlySet<string>
  readonly outgoing: readonly string[]
  readonly incoming: readonly string[]
  /** Lines that end in this position. */
  readonly endpointLineIds: readonly string[]
}

export interface LinePly {
  readonly ply: number
  readonly label: string
  readonly san: string
  readonly uci: string
  readonly color: Color
  readonly edgeId: string
  readonly role: MoveRole
  /** Position BEFORE this move. */
  readonly fromKey: OpeningPositionKey
  /** Position AFTER this move. */
  readonly toKey: OpeningPositionKey
  readonly fenAfter: string
}

export interface LineRecord {
  readonly id: string
  readonly variationId: string
  readonly name: string
  readonly kind: LineKind
  readonly plies: readonly LinePly[]
  readonly startKey: OpeningPositionKey
  readonly endKey: OpeningPositionKey
  readonly endpoint: EndpointDefinition
  readonly engineChecks: readonly EngineCheckRequest[]
  readonly sources: readonly string[]
}

export interface VariationRecord extends Omit<VariationDefinition, 'lines'> {
  readonly openingId: string
  readonly lineIds: readonly string[]
  readonly childIds: readonly string[]
  /** Number of ancestors (0 for top-level variations). */
  readonly depth: number
  readonly startKey: OpeningPositionKey
  readonly startPly: number
  /** Positions at or after the variation start in its own lines. */
  readonly specificKeys: ReadonlySet<OpeningPositionKey>
}

export interface RepertoireGraph {
  readonly opening: OpeningDefinition
  readonly rootKey: OpeningPositionKey
  readonly startKey: OpeningPositionKey
  readonly nodes: ReadonlyMap<OpeningPositionKey, PositionNode>
  readonly edges: ReadonlyMap<string, MoveEdge>
  readonly variations: ReadonlyMap<string, VariationRecord>
  readonly lines: ReadonlyMap<string, LineRecord>
}

export interface ValidationIssue {
  readonly severity: 'error'
  readonly where: string
  readonly message: string
}
