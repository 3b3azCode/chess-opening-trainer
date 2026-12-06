/**
 * Scope-aware view of a repertoire for training, plus contextual move validation.
 *
 * Chess legality is decided by the chess layer BEFORE anything here runs. This module only
 * answers repertoire questions inside the selected training scope:
 * - which moves the trainee is expected to play (primary / accepted alternative),
 * - which replies the opponent may choose (prepared opponent moves),
 * - whether a move is a transposition into a supported position,
 * - whether a move is known theory outside the selection, a known mistake, or simply
 *   outside the repertoire (which is NOT a chess verdict).
 *
 * Framework-free and engine-free.
 */
import type { Color } from '@/chess'
import type { EdgeMembership, LineKind, LineRecord, MoveEdge, MoveNote, MoveRole } from '@/openings/opening.types'
import { openingPositionKey } from '@/openings/position-key'
import type { OpeningPositionKey } from '@/openings/position-key'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { RepertoireVerdict } from './move-classification.types'

export interface ScopedMove {
  readonly edge: MoveEdge
  /** Best role among the in-scope memberships considered. */
  readonly role: MoveRole
  readonly variationIds: readonly string[]
  readonly lineIds: readonly string[]
  readonly lineKinds: readonly LineKind[]
  /** True when a main-track variation holds this move (preferred teaching move). */
  readonly mainTrack: boolean
}

export interface TrainingGraphOptions {
  readonly trainingSide: Color
  /** Opponent replies from trap lines are offered only when true. */
  readonly includeTraps: boolean
}

const TRAINEE_ROLE_ORDER: readonly MoveRole[] = ['primary', 'refutation', 'alternative', 'illustrative', 'mistake', 'opponent']

/** Variation ids of a selection, including every descendant variation. */
export function expandScope(repertoire: RepertoireService, variationIds: readonly string[]): Set<string> {
  const scope = new Set<string>()
  for (const id of variationIds) {
    if (repertoire.getVariation(id) === null) continue
    scope.add(id)
    for (const variation of repertoire.getVariations()) if (repertoire.isDescendantOf(variation.id, id)) scope.add(variation.id)
  }
  return scope
}

export class TrainingGraph {
  readonly repertoire: RepertoireService
  readonly scope: ReadonlySet<string>
  readonly options: TrainingGraphOptions
  /** Per trap line: index of the first opponent 'mistake' ply (trainee punishes from there on). */
  private readonly punishFrom = new Map<string, number>()
  private readonly terminalMemo = new Map<OpeningPositionKey, ReadonlySet<OpeningPositionKey>>()

  constructor(repertoire: RepertoireService, scopeVariationIds: readonly string[], options: TrainingGraphOptions) {
    this.repertoire = repertoire
    this.scope = expandScope(repertoire, scopeVariationIds)
    this.options = options
    for (const line of repertoire.graph.lines.values()) {
      if (line.kind !== 'trap') continue
      const index = line.plies.findIndex((ply) => ply.color !== options.trainingSide && ply.role === 'mistake')
      if (index >= 0) this.punishFrom.set(line.id, index)
    }
  }

  get trainingSide(): Color {
    return this.options.trainingSide
  }

  line(id: string): LineRecord | null {
    return this.repertoire.getLine(id)
  }

  /** In-scope memberships of an edge (trap lines filtered for opponent moves when excluded). */
  private memberships(edge: MoveEdge): EdgeMembership[] {
    return edge.memberships.filter((membership) => {
      if (!this.scope.has(membership.variationId)) return false
      if (edge.color === this.trainingSide || this.options.includeTraps) return true
      return this.line(membership.lineId)?.kind !== 'trap'
    })
  }

  private scoped(edge: MoveEdge, memberships: readonly EdgeMembership[]): ScopedMove {
    const roles = memberships.map((membership) => membership.role)
    const role = TRAINEE_ROLE_ORDER.find((candidate) => roles.includes(candidate)) ?? roles[0] ?? 'illustrative'
    const variationIds = [...new Set(memberships.map((membership) => membership.variationId))]
    const lineIds = [...new Set(memberships.map((membership) => membership.lineId))]
    return {
      edge,
      role,
      variationIds,
      lineIds,
      lineKinds: [...new Set(lineIds.map((id) => this.line(id)?.kind).filter((kind): kind is LineKind => kind !== undefined))],
      mainTrack: variationIds.some((id) => this.repertoire.getVariation(id)?.track === 'main'),
    }
  }

  private outgoing(key: OpeningPositionKey): MoveEdge[] {
    const node = this.repertoire.getNode(key)
    if (node === null) return []
    return node.outgoing.map((id) => this.repertoire.getEdge(id)).filter((edge): edge is MoveEdge => edge !== null)
  }

  /** True when a trainee membership is an accepted training move (not a mistake or plain illustration). */
  private acceptedMembership(edge: MoveEdge, membership: EdgeMembership): boolean {
    if (membership.role === 'primary' || membership.role === 'alternative' || membership.role === 'refutation') return true
    if (membership.role !== 'illustrative') return false
    // Follow-up moves of a trap line in which the OPPONENT erred: the trainee is punishing it.
    const from = this.punishFrom.get(membership.lineId)
    if (from === undefined) return false
    const index = this.line(membership.lineId)?.plies.findIndex((ply) => ply.edgeId === edge.id) ?? -1
    return index > from
  }

  /**
   * Moves the trainee may play here, best first: primary (main track first), then accepted
   * alternatives. Refutations and trap follow-ups count as primary.
   */
  expectedMoves(key: OpeningPositionKey): ScopedMove[] {
    const result: ScopedMove[] = []
    for (const edge of this.outgoing(key)) {
      if (edge.color !== this.trainingSide) continue
      const accepted = this.memberships(edge).filter((membership) => this.acceptedMembership(edge, membership))
      if (accepted.length === 0) continue
      const view = this.scoped(edge, accepted)
      const role: MoveRole = accepted.some((m) => m.role !== 'alternative') ? 'primary' : 'alternative'
      result.push({ ...view, role })
    }
    const rank = (move: ScopedMove): number => (move.role === 'primary' ? 0 : 2) + (move.mainTrack ? 0 : 1)
    return result.sort((a, b) => rank(a) - rank(b))
  }

  /** Prepared opponent replies in scope. */
  opponentCandidates(key: OpeningPositionKey): ScopedMove[] {
    const result: ScopedMove[] = []
    for (const edge of this.outgoing(key)) {
      if (edge.color === this.trainingSide) continue
      const memberships = this.memberships(edge).filter((m) => m.role === 'opponent' || m.role === 'mistake' || m.role === 'refutation')
      if (memberships.length === 0) continue
      result.push(this.scoped(edge, memberships))
    }
    return result
  }

  /** The in-scope edge for a move, whatever its role (null when not prepared in scope). */
  scopedEdge(key: OpeningPositionKey, uci: string): ScopedMove | null {
    const edge = this.repertoire.getEdge(`${key}|${uci}`)
    if (edge === null) return null
    const memberships = edge.memberships.filter((membership) => this.scope.has(membership.variationId))
    return memberships.length === 0 ? null : this.scoped(edge, memberships)
  }

  /** True when the position belongs to the selected scope. */
  isInScope(key: OpeningPositionKey): boolean {
    const node = this.repertoire.getNode(key)
    if (node === null) return false
    for (const id of node.variationIds) if (this.scope.has(id)) return true
    return false
  }

  /** Lines of the scope that end in this position (explicit training endpoints). */
  endpointLines(key: OpeningPositionKey): LineRecord[] {
    return this.repertoire
      .getEndpointLines(key)
      .filter((line) => this.scope.has(line.variationId) && (this.options.includeTraps || line.kind !== 'trap'))
  }

  /** Continuations for the side to move in the scope (trainee: accepted moves, opponent: prepared replies). */
  continuations(key: OpeningPositionKey, turn: Color): ScopedMove[] {
    return turn === this.trainingSide ? this.expectedMoves(key) : this.opponentCandidates(key)
  }

  /**
   * Terminal positions reachable from `key` when the trainee plays the recommended move and the
   * opponent any prepared reply. Memoized; cycles are cut.
   */
  reachableTerminals(key: OpeningPositionKey): ReadonlySet<OpeningPositionKey> {
    const cached = this.terminalMemo.get(key)
    if (cached !== undefined) return cached
    const result = this.collectTerminals(key, new Set())
    this.terminalMemo.set(key, result)
    return result
  }

  private collectTerminals(key: OpeningPositionKey, visiting: Set<OpeningPositionKey>): ReadonlySet<OpeningPositionKey> {
    const cached = this.terminalMemo.get(key)
    if (cached !== undefined) return cached
    if (visiting.has(key)) return new Set()
    visiting.add(key)
    const node = this.repertoire.getNode(key)
    const turn = node?.turn ?? 'w'
    let next = this.continuations(key, turn)
    // The trainee follows the recommended move (expectedMoves is sorted: main-track primary first);
    // other accepted moves are the user's choice and are not coverage targets.
    if (turn === this.trainingSide) next = next.slice(0, 1)
    const result = new Set<OpeningPositionKey>()
    if (next.length === 0) result.add(key)
    for (const move of next) for (const terminal of this.collectTerminals(move.edge.to, visiting)) result.add(terminal)
    visiting.delete(key)
    this.terminalMemo.set(key, result)
    return result
  }

  /** Note for an edge, preferring the given variations (then any variation). */
  note(edge: MoveEdge, preferredVariationIds: readonly string[] = []): MoveNote | null {
    // A note written for one of the preferred variations (or their ancestors) wins over any other.
    for (const id of preferredVariationIds) {
      const chain = this.repertoire.getAncestry(id)
      for (let index = chain.length - 1; index >= 0; index -= 1) {
        const note = edge.notes.get(chain[index]!.id)
        if (note !== undefined) return note
      }
    }
    return this.repertoire.getNote(edge.id)
  }
}

export interface AttemptValidation {
  readonly verdict: RepertoireVerdict
  /** The in-scope prepared move (expected or not), when there is one. */
  readonly scoped: ScopedMove | null
  /** For book moves outside the selection: variations of the opening that contain the move. */
  readonly outsideVariationIds: readonly string[]
  /** Any repertoire edge for the move (note lookup), in or out of scope. */
  readonly edge: MoveEdge | null
}

export interface ValidateAttemptInput {
  readonly graph: TrainingGraph
  readonly keyBefore: OpeningPositionKey
  readonly uci: string
  readonly fenAfter: string
  /** Optional: true when a position is a named opening position (lichess dataset). */
  readonly isBookPosition?: (fen: string) => boolean
  /** Learn / fixed line: accepted moves are narrowed to these (others accepted become alternatives). */
  readonly expectedUci?: readonly string[]
}

/**
 * Contextual repertoire verdict for a LEGAL trainee move (legality is checked first by the
 * chess layer; illegal moves never reach this function in the app).
 */
export function validateAttempt(input: ValidateAttemptInput): AttemptValidation {
  const { graph, keyBefore, uci, fenAfter } = input
  const repertoire = graph.repertoire
  const edge = repertoire.getEdge(`${keyBefore}|${uci}`)
  const expected = graph.expectedMoves(keyBefore)
  const match = expected.find((move) => move.edge.uci === uci)

  if (match !== undefined) {
    const isRecommended = input.expectedUci === undefined ? match.role === 'primary' : input.expectedUci.includes(uci)
    return {
      verdict: isRecommended ? 'repertoire-primary' : 'repertoire-alternative',
      scoped: match,
      outsideVariationIds: [],
      edge: match.edge,
    }
  }

  const scoped = graph.scopedEdge(keyBefore, uci)
  if (scoped !== null && scoped.role === 'mistake') {
    return { verdict: 'known-mistake', scoped, outsideVariationIds: [], edge: scoped.edge }
  }

  const keyAfter = openingPositionKey(fenAfter)
  if (keyAfter !== null && graph.isInScope(keyAfter) && graph.continuations(keyAfter, turnOf(fenAfter)).length + graph.endpointLines(keyAfter).length > 0) {
    return { verdict: 'transposition', scoped, outsideVariationIds: [], edge }
  }

  if (edge !== null) {
    const roles = edge.memberships.map((membership) => membership.role)
    const playable = roles.some((role) => role === 'primary' || role === 'alternative' || role === 'refutation' || role === 'opponent')
    if (!playable && roles.includes('mistake')) return { verdict: 'known-mistake', scoped, outsideVariationIds: [], edge }
    const outside = [...new Set(edge.memberships.filter((m) => !graph.scope.has(m.variationId)).map((m) => m.variationId))]
    return { verdict: 'book-outside-selection', scoped, outsideVariationIds: outside, edge }
  }

  if (keyAfter !== null && repertoire.getNode(keyAfter) !== null) {
    const node = repertoire.getNode(keyAfter)!
    return { verdict: 'book-outside-selection', scoped: null, outsideVariationIds: [...node.variationIds], edge: null }
  }

  if (input.isBookPosition?.(fenAfter) === true) {
    return { verdict: 'book-outside-selection', scoped: null, outsideVariationIds: [], edge: null }
  }

  return { verdict: 'outside-repertoire', scoped: null, outsideVariationIds: [], edge: null }
}

function turnOf(fen: string): Color {
  return fen.split(/\s+/)[1] === 'b' ? 'b' : 'w'
}
