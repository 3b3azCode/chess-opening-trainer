/**
 * Read-only queries over one opening's repertoire graph. Framework-free and engine-free:
 * repertoire membership is curated theory, never derived from engine output.
 */
import type {
  LinePly,
  LineRecord,
  MoveEdge,
  MoveNote,
  MoveRole,
  OpeningDefinition,
  PositionNode,
  RepertoireGraph,
  VariationRecord,
} from './opening.types.ts'
import { openingPositionKey } from './position-key.ts'
import type { OpeningPositionKey } from './position-key.ts'

export interface ContinuationView {
  readonly edge: MoveEdge
  /** Role in the requested variation context (or the most relevant role overall). */
  readonly role: MoveRole
  readonly variationIds: readonly string[]
  readonly lineIds: readonly string[]
}

export interface VariationMatch {
  /** Every variation whose specific positions include this one. */
  readonly variations: readonly VariationRecord[]
  /** The single most specific variation, or null when ambiguous or none. */
  readonly mostSpecific: VariationRecord | null
  /** Several unrelated variations share this position. */
  readonly ambiguous: boolean
  /** Deepest common ancestor of the candidates when ambiguous. */
  readonly commonAncestor: VariationRecord | null
}

export interface TranspositionInfo {
  readonly key: OpeningPositionKey
  /** Distinct move sequences (by line) that reach this position. */
  readonly incomingEdges: readonly MoveEdge[]
  readonly variationIds: readonly string[]
}

export interface CoverageMetrics {
  readonly positions: number
  readonly edges: number
  readonly variations: number
  readonly lines: number
  readonly principalLines: number
  readonly trapLines: number
  /** Opponent moves the repertoire prepares for. */
  readonly opponentReplies: number
  /** Positions where the opponent has two or more prepared replies. */
  readonly opponentBranchPoints: number
  /** Notes attached to moves (per move and variation). */
  readonly annotations: number
  /** Distinct end positions of lines (explicit training endpoints). */
  readonly endpoints: number
  /** Positions reached by more than one move order. */
  readonly transpositions: number
  /** Longest principal line, in full moves. */
  readonly longestPrincipalMoves: number
}

const ROLE_PRIORITY: readonly MoveRole[] = ['primary', 'alternative', 'opponent', 'refutation', 'mistake', 'illustrative']

export class RepertoireService {
  readonly graph: RepertoireGraph
  private readonly coverageCache: { value: CoverageMetrics | null } = { value: null }

  constructor(graph: RepertoireGraph) {
    this.graph = graph
  }

  get opening(): OpeningDefinition {
    return this.graph.opening
  }

  // ----- variations -------------------------------------------------------

  getVariations(): readonly VariationRecord[] {
    return [...this.graph.variations.values()]
  }

  getRootVariations(): readonly VariationRecord[] {
    return this.getVariations().filter((variation) => variation.parentId === null)
  }

  getVariation(id: string): VariationRecord | null {
    return this.graph.variations.get(id) ?? null
  }

  getChildren(id: string): readonly VariationRecord[] {
    return (this.graph.variations.get(id)?.childIds ?? []).map((child) => this.graph.variations.get(child)!).filter(Boolean)
  }

  /** The variation and its ancestors, root first. */
  getAncestry(id: string): readonly VariationRecord[] {
    const chain: VariationRecord[] = []
    let current = this.graph.variations.get(id) ?? null
    while (current !== null) {
      chain.unshift(current)
      current = current.parentId === null ? null : (this.graph.variations.get(current.parentId) ?? null)
    }
    return chain
  }

  isDescendantOf(id: string, ancestorId: string): boolean {
    return this.getAncestry(id).some((variation) => variation.id === ancestorId) && id !== ancestorId
  }

  getVariationsByCategory(categoryId: string): readonly VariationRecord[] {
    return this.getVariations().filter((variation) => variation.category === categoryId)
  }

  // ----- lines ------------------------------------------------------------

  getLine(id: string): LineRecord | null {
    return this.graph.lines.get(id) ?? null
  }

  /** Lines of a variation, optionally including its descendants. Principal lines first. */
  getLines(variationId: string, options: { includeDescendants?: boolean } = {}): readonly LineRecord[] {
    const ids = new Set([variationId])
    if (options.includeDescendants === true) {
      for (const variation of this.getVariations()) if (this.isDescendantOf(variation.id, variationId)) ids.add(variation.id)
    }
    const order: Record<string, number> = { principal: 0, 'opponent-branch': 1, alternative: 2, trap: 3 }
    return [...this.graph.lines.values()]
      .filter((line) => ids.has(line.variationId))
      .sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9))
  }

  getPrincipalLine(variationId: string): LineRecord | null {
    return this.getLines(variationId).find((line) => line.kind === 'principal') ?? null
  }

  /** Trap and mistake lines, across the opening or within one variation tree. */
  getTrapLines(variationId?: string): readonly LineRecord[] {
    const lines =
      variationId === undefined ? [...this.graph.lines.values()] : this.getLines(variationId, { includeDescendants: true })
    return lines.filter((line) => line.kind === 'trap')
  }

  /** The principal line's plies from the variation start on (the teaching sequence). */
  traverseVariation(variationId: string): readonly LinePly[] {
    const variation = this.graph.variations.get(variationId)
    const line = this.getPrincipalLine(variationId)
    if (variation === undefined || line === null) return []
    return line.plies.slice(variation.startPly)
  }

  /** First line (preferring the given variation tree) whose moves start with `path` (UCI). */
  findLineForPath(path: readonly string[], preferredVariationId?: string): LineRecord | null {
    const matches = (line: LineRecord): boolean =>
      path.length <= line.plies.length && path.every((uci, index) => line.plies[index]?.uci === uci)
    if (preferredVariationId !== undefined) {
      const preferred = this.getLines(preferredVariationId, { includeDescendants: true }).find(matches)
      if (preferred !== undefined) return preferred
    }
    const all = [...this.graph.lines.values()]
    return all.find((line) => line.kind === 'principal' && matches(line)) ?? all.find(matches) ?? null
  }

  // ----- positions --------------------------------------------------------

  getStartNode(): PositionNode {
    return this.graph.nodes.get(this.graph.startKey)!
  }

  getRootNode(): PositionNode {
    return this.graph.nodes.get(this.graph.rootKey)!
  }

  getNode(key: OpeningPositionKey): PositionNode | null {
    return this.graph.nodes.get(key) ?? null
  }

  findByFen(fen: string): PositionNode | null {
    const key = openingPositionKey(fen)
    return key === null ? null : this.getNode(key)
  }

  getEdge(id: string): MoveEdge | null {
    return this.graph.edges.get(id) ?? null
  }

  /** Repertoire continuations from a position, optionally in one variation tree. */
  getContinuations(key: OpeningPositionKey, variationId?: string): readonly ContinuationView[] {
    const node = this.graph.nodes.get(key)
    if (node === undefined) return []
    const scope = variationId === undefined ? null : this.scopeOf(variationId)
    const views: ContinuationView[] = []
    for (const edgeId of node.outgoing) {
      const edge = this.graph.edges.get(edgeId)
      if (edge === undefined) continue
      const memberships = scope === null ? edge.memberships : edge.memberships.filter((m) => scope.has(m.variationId))
      if (memberships.length === 0) continue
      const own = variationId === undefined ? [] : memberships.filter((m) => m.variationId === variationId)
      const roles = (own.length > 0 ? own : memberships).map((m) => m.role)
      const role = ROLE_PRIORITY.find((candidate) => roles.includes(candidate)) ?? roles[0]!
      views.push({
        edge,
        role,
        variationIds: [...new Set(memberships.map((m) => m.variationId))],
        lineIds: [...new Set(memberships.map((m) => m.lineId))],
      })
    }
    return views.sort((a, b) => ROLE_PRIORITY.indexOf(a.role) - ROLE_PRIORITY.indexOf(b.role))
  }

  getPrimaryMoves(key: OpeningPositionKey, variationId?: string): readonly MoveEdge[] {
    return this.byRole(key, 'primary', variationId)
  }

  getAlternativeMoves(key: OpeningPositionKey, variationId?: string): readonly MoveEdge[] {
    return this.byRole(key, 'alternative', variationId)
  }

  getOpponentResponses(key: OpeningPositionKey, variationId?: string): readonly MoveEdge[] {
    return this.byRole(key, 'opponent', variationId)
  }

  /** Role of a move in the repertoire (in a variation tree when given), or null if not covered. */
  getMoveRole(key: OpeningPositionKey, uci: string, variationId?: string): MoveRole | null {
    return this.getContinuations(key, variationId).find((view) => view.edge.uci === uci)?.role ?? null
  }

  /** True when the move is a primary or accepted alternative repertoire move. */
  isRepertoireMove(key: OpeningPositionKey, uci: string, variationId?: string): boolean {
    const role = this.getMoveRole(key, uci, variationId)
    return role === 'primary' || role === 'alternative'
  }

  /** Lines that end in this position (explicit training endpoints). */
  getEndpointLines(key: OpeningPositionKey): readonly LineRecord[] {
    return (this.graph.nodes.get(key)?.endpointLineIds ?? []).map((id) => this.graph.lines.get(id)!).filter(Boolean)
  }

  getEndpoints(variationId: string): readonly LineRecord[] {
    return this.getLines(variationId, { includeDescendants: true })
  }

  /** Note for a move, preferring the variation, then its ancestors, then any variation. */
  getNote(edgeId: string, variationId?: string): MoveNote | null {
    const edge = this.graph.edges.get(edgeId)
    if (edge === undefined) return null
    if (variationId !== undefined) {
      const chain = this.getAncestry(variationId)
      for (let index = chain.length - 1; index >= 0; index -= 1) {
        const note = edge.notes.get(chain[index]!.id)
        if (note !== undefined) return note
      }
    }
    return edge.notes.values().next().value ?? null
  }

  /** Which variations a position belongs to, and the most specific one. */
  matchVariations(key: OpeningPositionKey): VariationMatch {
    const candidates = this.getVariations().filter((variation) => variation.specificKeys.has(key))
    const leaves = candidates.filter(
      (candidate) => !candidates.some((other) => other.id !== candidate.id && this.isDescendantOf(other.id, candidate.id)),
    )
    if (leaves.length === 0) return { variations: [], mostSpecific: null, ambiguous: false, commonAncestor: null }
    if (leaves.length === 1) return { variations: candidates, mostSpecific: leaves[0]!, ambiguous: false, commonAncestor: null }
    return { variations: candidates, mostSpecific: null, ambiguous: true, commonAncestor: this.commonAncestor(leaves) }
  }

  /** Positions reached by more than one move order inside the repertoire. */
  getTranspositions(): readonly TranspositionInfo[] {
    const result: TranspositionInfo[] = []
    for (const node of this.graph.nodes.values()) {
      if (node.incoming.length < 2) continue
      const incomingEdges = node.incoming.map((id) => this.graph.edges.get(id)!).filter(Boolean)
      result.push({ key: node.key, incomingEdges, variationIds: [...node.variationIds] })
    }
    return result
  }

  isTransposition(key: OpeningPositionKey): boolean {
    return (this.graph.nodes.get(key)?.incoming.length ?? 0) > 1
  }

  coverage(): CoverageMetrics {
    if (this.coverageCache.value !== null) return this.coverageCache.value
    let opponentReplies = 0
    let annotations = 0
    for (const edge of this.graph.edges.values()) {
      if (edge.color !== this.opening.trainingSide) opponentReplies += 1
      annotations += edge.notes.size
    }
    let opponentBranchPoints = 0
    for (const node of this.graph.nodes.values()) {
      if (node.turn !== this.opening.trainingSide && node.outgoing.length >= 2) opponentBranchPoints += 1
    }
    const lines = [...this.graph.lines.values()]
    const principal = lines.filter((line) => line.kind === 'principal')
    const value: CoverageMetrics = {
      positions: this.graph.nodes.size,
      edges: this.graph.edges.size,
      variations: this.graph.variations.size,
      lines: lines.length,
      principalLines: principal.length,
      trapLines: lines.filter((line) => line.kind === 'trap').length,
      opponentReplies,
      opponentBranchPoints,
      annotations,
      endpoints: new Set(lines.map((line) => line.endKey)).size,
      transpositions: this.getTranspositions().length,
      longestPrincipalMoves: Math.max(0, ...principal.map((line) => Math.ceil(line.plies.length / 2))),
    }
    this.coverageCache.value = value
    return value
  }

  // ----- helpers ----------------------------------------------------------

  private scopeOf(variationId: string): Set<string> {
    const scope = new Set([variationId])
    for (const variation of this.getVariations()) if (this.isDescendantOf(variation.id, variationId)) scope.add(variation.id)
    return scope
  }

  private byRole(key: OpeningPositionKey, role: MoveRole, variationId?: string): readonly MoveEdge[] {
    return this.getContinuations(key, variationId)
      .filter((view) => view.role === role)
      .map((view) => view.edge)
  }

  private commonAncestor(variations: readonly VariationRecord[]): VariationRecord | null {
    const chains = variations.map((variation) => this.getAncestry(variation.id))
    let common: VariationRecord | null = null
    for (let index = 0; ; index += 1) {
      const candidate = chains[0]?.[index]
      if (candidate === undefined || !chains.every((chain) => chain[index]?.id === candidate.id)) return common
      common = candidate
    }
  }
}
