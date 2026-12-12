/**
 * Builds the position graph of one opening from its authored lines and validates it.
 *
 * Every line is replayed with chess.js (line.parser). Positions become nodes keyed by the
 * canonical opening key, so different move orders reaching the same position share one
 * node (transpositions). Moves become edges; each edge records, per variation, the line
 * and the contextual role of the move. Notes are stored per variation on the edge, so
 * the same move can carry branch-specific explanations.
 *
 * All problems are collected as ValidationIssues; callers decide whether to throw.
 */
import type { AnnotationColor } from '@/types/annotation.types'
import { parseLine } from './line.parser.ts'
import type { ParsedPly, ReplayMemo } from './line.parser.ts'
import type {
  EdgeMembership,
  LineDefinition,
  LineKind,
  LinePly,
  LineRecord,
  MoveEdge,
  MoveNote,
  MoveNoteDefinition,
  MoveRole,
  OpeningDefinition,
  PositionNode,
  RepertoireGraph,
  ValidationIssue,
  VariationDefinition,
  VariationRecord,
} from './opening.types.ts'
import { openingPositionKey } from './position-key.ts'
import type { OpeningPositionKey } from './position-key.ts'

const FILES = 'abcdefgh'
const COLORS: readonly AnnotationColor[] = ['green', 'red', 'orange', 'blue']
const LINE_ORDER: Readonly<Record<LineKind, number>> = { principal: 0, 'opponent-branch': 1, alternative: 2, trap: 3 }
const TRAINING_ROLES: ReadonlySet<MoveRole> = new Set(['primary', 'alternative', 'illustrative', 'mistake', 'refutation'])
const OPPONENT_ROLES: ReadonlySet<MoveRole> = new Set(['opponent', 'illustrative', 'mistake', 'refutation'])

export interface BuildResult {
  readonly graph: RepertoireGraph | null
  readonly issues: readonly ValidationIssue[]
}

interface MutableNode {
  key: OpeningPositionKey
  fen: string
  turn: 'w' | 'b'
  ply: number
  isApproach: boolean
  variationIds: Set<string>
  outgoing: Set<string>
  incoming: Set<string>
  endpointLineIds: string[]
}

interface MutableEdge {
  id: string
  from: OpeningPositionKey
  to: OpeningPositionKey
  uci: string
  san: string
  color: 'w' | 'b'
  memberships: EdgeMembership[]
  notes: Map<string, MoveNote>
}

function isSquareName(value: string): boolean {
  return value.length === 2 && FILES.includes(value.charAt(0)) && '12345678'.includes(value.charAt(1))
}

function parseColor(raw: string | undefined): AnnotationColor | null {
  if (raw === undefined) return 'green'
  return (COLORS as readonly string[]).includes(raw) ? (raw as AnnotationColor) : null
}

export function buildRepertoireGraph(opening: OpeningDefinition): BuildResult {
  const issues: ValidationIssue[] = []
  // Work shared by the lines of this build: they have most of their first moves in common.
  const replayed: ReplayMemo = new Map()
  const keys = new Map<string, OpeningPositionKey>()
  const keyOf = (fen: string): OpeningPositionKey => {
    let key = keys.get(fen)
    if (key === undefined) {
      key = trustedKey(fen)
      keys.set(fen, key)
    }
    return key
  }
  const issue = (where: string, message: string): void => {
    issues.push({ severity: 'error', where, message })
  }

  // ----- opening metadata -------------------------------------------------
  for (const field of ['id', 'name', 'description', 'dataVersion'] as const) {
    if (opening[field].trim().length === 0) issue(`opening ${opening.id}`, `Missing ${field}.`)
  }
  if (opening.objectives.length === 0) issue(`opening ${opening.id}`, 'At least one objective is required.')
  if (opening.sources.length === 0) issue(`opening ${opening.id}`, 'At least one source reference is required.')
  const startKey = openingPositionKey(opening.startFen)
  if (startKey === null) {
    issue(`opening ${opening.id}`, `Invalid start FEN "${opening.startFen}".`)
    return { graph: null, issues }
  }
  const root = parseLine(opening.startFen, opening.rootMoves, replayed)
  if (!root.ok) {
    issue(`opening ${opening.id}`, `rootMoves: ${root.error}`)
    return { graph: null, issues }
  }
  const rootPlies = root.plies
  const rootKey = rootPlies.length === 0 ? startKey : keyOf(rootPlies[rootPlies.length - 1]!.fenAfter)
  const sourceIds = new Set(opening.sources.map((source) => source.id))
  const categoryIds = new Set<string>()
  for (const category of opening.categories) {
    if (categoryIds.has(category.id)) issue(`category ${category.id}`, 'Duplicate category id.')
    categoryIds.add(category.id)
  }

  // ----- variations: ids, hierarchy --------------------------------------
  const variationDefs = new Map<string, VariationDefinition>()
  const lineIds = new Set<string>()
  for (const variation of opening.variations) {
    if (variationDefs.has(variation.id)) issue(`variation ${variation.id}`, 'Duplicate variation id.')
    variationDefs.set(variation.id, variation)
    for (const line of variation.lines) {
      if (lineIds.has(line.id)) issue(`line ${line.id}`, 'Duplicate line id.')
      lineIds.add(line.id)
    }
  }
  const depthOf = (id: string): number => {
    let depth = 0
    let current = variationDefs.get(id)?.parentId ?? null
    const seen = new Set<string>([id])
    while (current !== null) {
      if (seen.has(current)) return -1
      seen.add(current)
      depth += 1
      current = variationDefs.get(current)?.parentId ?? null
    }
    return depth
  }
  const childrenOf = new Map<string, string[]>()
  for (const variation of opening.variations) {
    const where = `variation ${variation.id}`
    if (variation.name.trim().length === 0) issue(where, 'Missing name.')
    if (variation.description.trim().length === 0) issue(where, 'Missing description.')
    if (!categoryIds.has(variation.category)) issue(where, `Unknown category "${variation.category}".`)
    if (variation.parentId !== null) {
      if (!variationDefs.has(variation.parentId)) issue(where, `Unknown parent "${variation.parentId}".`)
      else childrenOf.set(variation.parentId, [...(childrenOf.get(variation.parentId) ?? []), variation.id])
    }
    if (depthOf(variation.id) < 0) issue(where, 'Parent chain contains a cycle.')
    for (const alias of variation.aliases ?? []) {
      if (!sourceIds.has(alias.sourceId)) issue(where, `Alias "${alias.name}" cites unknown source "${alias.sourceId}".`)
    }
  }

  // ----- replay lines ------------------------------------------------------
  const nodes = new Map<OpeningPositionKey, MutableNode>()
  const edges = new Map<string, MutableEdge>()
  const lines = new Map<string, LineRecord>()
  const variationStarts = new Map<string, { key: OpeningPositionKey; ply: number; entryKeys: Set<OpeningPositionKey> }>()

  const ensureNode = (fen: string, ply: number): MutableNode => {
    const key = keyOf(fen)
    let node = nodes.get(key)
    if (node === undefined) {
      node = {
        key,
        fen,
        turn: key.split(' ')[1] === 'b' ? 'b' : 'w',
        ply,
        isApproach: false,
        variationIds: new Set(),
        outgoing: new Set(),
        incoming: new Set(),
        endpointLineIds: [],
      }
      nodes.set(key, node)
    } else if (ply < node.ply) {
      node.ply = ply
      node.fen = fen
    }
    return node
  }
  ensureNode(opening.startFen, 0)

  const parseStart = (where: string, text: string): readonly ParsedPly[] | null => {
    const parsed = parseLine(opening.startFen, text, replayed)
    if (!parsed.ok) {
      issue(where, `startMoves "${text}": ${parsed.error}`)
      return null
    }
    return parsed.plies
  }
  const isPrefix = (prefix: readonly ParsedPly[], plies: readonly ParsedPly[]): boolean =>
    prefix.length <= plies.length && prefix.every((ply, index) => plies[index]?.uci === ply.uci)

  // Main-track coherence: one primary move per position across main-track variations.
  const mainPrimary = new Map<OpeningPositionKey, { uci: string; variationId: string }>()
  // Roles already decided for this variation by earlier lines (principal lines first).
  const decided = new Map<string, Map<string, MoveRole>>()
  const diverged = new Set<string>()

  for (const variation of opening.variations) {
    const where = `variation ${variation.id}`
    const start = parseStart(where, variation.startMoves)
    const alternativeStarts = (variation.alternativeStarts ?? []).map((text) => parseStart(where, text))
    if (start === null || alternativeStarts.some((value) => value === null)) continue
    const entries = [start, ...(alternativeStarts as (readonly ParsedPly[])[])]
    const startKeyOfVariation = start.length === 0 ? startKey : keyOf(start[start.length - 1]!.fenAfter)
    variationStarts.set(variation.id, {
      key: startKeyOfVariation,
      ply: start.length,
      entryKeys: new Set(entries.map((entry) => (entry.length === 0 ? startKey : keyOf(entry[entry.length - 1]!.fenAfter)))),
    })
    if (variation.parentId !== null) {
      const parent = variationDefs.get(variation.parentId)
      if (parent !== undefined) {
        const parentStart = parseLine(opening.startFen, parent.startMoves, replayed)
        if (parentStart.ok && !isPrefix(parentStart.plies, start)) {
          issue(where, `startMoves must extend the parent's startMoves (${parent.startMoves}).`)
        }
      }
    }
    if (variation.lines.length === 0 && (childrenOf.get(variation.id) ?? []).length === 0) {
      issue(where, 'A variation needs lines or child variations.')
    }
    if (variation.lines.length > 0 && !variation.lines.some((line) => line.kind === 'principal')) {
      issue(where, 'A variation with lines needs at least one principal line.')
    }

    const roleOf = new Map<string, MoveRole>()
    const primaryAt = new Map<OpeningPositionKey, string>()
    const ordered = [...variation.lines].sort((a, b) => LINE_ORDER[a.kind] - LINE_ORDER[b.kind])
    for (const line of ordered) {
      const record = replayLine(variation, line, entries)
      if (record === null) continue
      lines.set(record.id, record)

      for (const ply of record.plies) {
        const edgeWhere = `line ${line.id} ${ply.label}`
        const previous = roleOf.get(ply.edgeId)
        if (previous !== undefined && previous !== ply.role) {
          issue(edgeWhere, `Role "${ply.role}" conflicts with role "${previous}" given to the same move elsewhere in ${variation.id}.`)
        }
        roleOf.set(ply.edgeId, ply.role)
        if (ply.role === 'primary') {
          const existing = primaryAt.get(ply.fromKey)
          if (existing !== undefined && existing !== ply.uci) {
            issue(edgeWhere, `Two primary moves (${existing}, ${ply.uci}) for the same position in ${variation.id}.`)
          }
          primaryAt.set(ply.fromKey, ply.uci)
          if (variation.track === 'main') {
            const main = mainPrimary.get(ply.fromKey)
            if (main !== undefined && main.uci !== ply.uci) {
              issue(edgeWhere, `Main repertoire is not coherent: ${variation.id} plays ${ply.uci} where ${main.variationId} plays ${main.uci}.`)
            } else {
              mainPrimary.set(ply.fromKey, { uci: ply.uci, variationId: variation.id })
            }
          }
        }
      }
    }
  }

  function replayLine(
    variation: VariationDefinition,
    line: LineDefinition,
    entries: readonly (readonly ParsedPly[])[],
  ): LineRecord | null {
    const where = `line ${line.id}`
    if (line.name.trim().length === 0) issue(where, 'Missing name.')
    if (line.endpoint.title.trim().length === 0 || line.endpoint.summary.trim().length === 0) {
      issue(where, 'Endpoint needs a title and a summary.')
    }
    for (const sourceId of line.sources ?? []) {
      if (!sourceIds.has(sourceId)) issue(where, `Unknown source "${sourceId}".`)
    }
    const parsed = parseLine(opening.startFen, line.moves, replayed)
    if (!parsed.ok) {
      issue(where, parsed.error)
      return null
    }
    const plies = parsed.plies
    if (plies.length === 0) {
      issue(where, 'A line needs at least one move.')
      return null
    }
    if (!entries.some((entry) => isPrefix(entry, plies))) {
      issue(where, `Line does not start with the variation start (${variation.startMoves}) or one of its alternative starts.`)
    }
    const labels = new Set(plies.map((ply) => ply.label))
    for (const label of Object.keys(line.roles ?? {})) {
      if (!labels.has(label)) issue(where, `Role given for "${label}", which is not a move of this line.`)
    }
    for (const label of Object.keys(line.notes ?? {})) {
      if (!labels.has(label)) issue(where, `Note given for "${label}", which is not a move of this line.`)
    }
    for (const check of line.engineChecks ?? []) {
      if (!labels.has(check.label)) issue(where, `Engine check requested for "${check.label}", which is not a move of this line.`)
    }

    const records: LinePly[] = []
    const seen = new Set<OpeningPositionKey>([keyOf(opening.startFen)])
    for (const ply of plies) {
      const fromNode = ensureNode(ply.fenBefore, ply.ply - 1)
      const toNode = ensureNode(ply.fenAfter, ply.ply)
      fromNode.variationIds.add(variation.id)
      toNode.variationIds.add(variation.id)
      if (seen.has(toNode.key)) issue(`${where} ${ply.label}`, 'The line repeats a position (cycle).')
      seen.add(toNode.key)

      const role = resolveRole(variation, line, ply)
      const allowed = ply.color === opening.trainingSide ? TRAINING_ROLES : OPPONENT_ROLES
      if (!allowed.has(role)) {
        issue(`${where} ${ply.label}`, `Role "${role}" is not allowed for a ${ply.color === opening.trainingSide ? 'repertoire-side' : 'opponent'} move.`)
      }

      const edgeId = `${fromNode.key}|${ply.uci}`
      let edge = edges.get(edgeId)
      if (edge === undefined) {
        edge = { id: edgeId, from: fromNode.key, to: toNode.key, uci: ply.uci, san: ply.san, color: ply.color, memberships: [], notes: new Map() }
        edges.set(edgeId, edge)
      }
      if (!edge.memberships.some((m) => m.variationId === variation.id && m.lineId === line.id)) {
        edge.memberships.push({ variationId: variation.id, lineId: line.id, role })
      }
      fromNode.outgoing.add(edgeId)
      toNode.incoming.add(edgeId)

      const noteDef = line.notes?.[ply.label]
      if (noteDef !== undefined) {
        const note = toNote(`${where} ${ply.label}`, noteDef, line.id, ply.label)
        if (note !== null) {
          if (edge.notes.has(variation.id)) {
            issue(`${where} ${ply.label}`, `This move already has a note in ${variation.id}; keep one note per move and variation.`)
          } else {
            edge.notes.set(variation.id, note)
          }
        }
      }
      records.push({
        ply: ply.ply,
        label: ply.label,
        san: ply.san,
        uci: ply.uci,
        color: ply.color,
        edgeId,
        role,
        fromKey: fromNode.key,
        toKey: toNode.key,
        fenAfter: ply.fenAfter,
      })
    }
    const endKey = records[records.length - 1]!.toKey
    nodes.get(endKey)?.endpointLineIds.push(line.id)
    return {
      id: line.id,
      variationId: variation.id,
      name: line.name,
      kind: line.kind,
      plies: records,
      startKey: keyOf(opening.startFen),
      endKey,
      endpoint: line.endpoint,
      engineChecks: line.engineChecks ?? [],
      sources: line.sources ?? [],
    }
  }

  function resolveRole(variation: VariationDefinition, line: LineDefinition, ply: ParsedPly): MoveRole {
    let roles = decided.get(variation.id)
    if (roles === undefined) {
      roles = new Map()
      decided.set(variation.id, roles)
    }
    const edgeKey = `${keyOf(ply.fenBefore)}|${ply.uci}`
    const explicit = line.roles?.[ply.label]
    const previous = roles.get(edgeKey)
    let role: MoveRole
    if (explicit !== undefined) role = explicit
    else if (previous !== undefined) role = previous
    else if (ply.color !== opening.trainingSide) role = 'opponent'
    else if (line.kind === 'principal' || line.kind === 'opponent-branch') role = 'primary'
    else if (line.kind === 'alternative') {
      role = diverged.has(line.id) ? 'primary' : 'alternative'
      diverged.add(line.id)
    } else role = 'illustrative'
    if (!roles.has(edgeKey)) roles.set(edgeKey, role)
    return role
  }

  function toNote(where: string, def: MoveNoteDefinition, lineId: string, label: string): MoveNote | null {
    if (def.text.trim().length === 0) {
      issue(where, 'Note text is empty.')
      return null
    }
    const arrows: { from: string; to: string; color: AnnotationColor }[] = []
    for (const spec of def.arrows ?? []) {
      const [squares, colorName] = spec.split(':')
      const from = squares?.slice(0, 2) ?? ''
      const to = squares?.slice(2, 4) ?? ''
      const color = parseColor(colorName)
      if (squares?.length !== 4 || !isSquareName(from) || !isSquareName(to) || from === to || color === null) {
        issue(where, `Invalid arrow "${spec}".`)
        continue
      }
      arrows.push({ from, to, color })
    }
    const squares: { square: string; color: AnnotationColor }[] = []
    for (const spec of def.squares ?? []) {
      const [square, colorName] = spec.split(':')
      const color = parseColor(colorName)
      if (square === undefined || !isSquareName(square) || color === null) {
        issue(where, `Invalid square "${spec}".`)
        continue
      }
      squares.push({ square, color })
    }
    const { arrows: _a, squares: _s, ...rest } = def
    void _a
    void _s
    return { ...rest, arrows, squares, lineId, label }
  }

  if (issues.length > 0 && lines.size === 0) return { graph: null, issues }

  // ----- variation records ------------------------------------------------
  const variations = new Map<string, VariationRecord>()
  const ownSpecific = new Map<string, Set<OpeningPositionKey>>()
  for (const variation of opening.variations) {
    const start = variationStarts.get(variation.id)
    const specific = new Set<OpeningPositionKey>()
    // End positions of lines that transpose INTO another variation belong to that variation,
    // unless this variation also reaches them in some other way.
    const handedOver = new Set<OpeningPositionKey>()
    const kept = new Set<OpeningPositionKey>()
    if (start !== undefined) {
      for (const line of lines.values()) {
        if (line.variationId !== variation.id) continue
        const handsOver =
          line.endpoint.kind === 'transposition' &&
          line.endpoint.transposesTo !== undefined &&
          line.endpoint.transposesTo !== variation.id
        let inside = start.entryKeys.has(line.startKey)
        if (inside) {
          specific.add(line.startKey)
          kept.add(line.startKey)
        }
        line.plies.forEach((ply, index) => {
          if (!inside && start.entryKeys.has(ply.toKey)) inside = true
          if (!inside) return
          specific.add(ply.toKey)
          if (handsOver && index === line.plies.length - 1) handedOver.add(ply.toKey)
          else kept.add(ply.toKey)
        })
      }
      for (const key of handedOver) if (!kept.has(key)) specific.delete(key)
      // A grouping variation without lines is specific from its start position.
      specific.add(start.key)
    }
    ownSpecific.set(variation.id, specific)
  }
  const allSpecific = (id: string): Set<OpeningPositionKey> => {
    const result = new Set(ownSpecific.get(id) ?? [])
    for (const child of childrenOf.get(id) ?? []) for (const key of allSpecific(child)) result.add(key)
    return result
  }
  for (const variation of opening.variations) {
    const start = variationStarts.get(variation.id)
    if (start === undefined) continue
    const { lines: definedLines, ...meta } = variation
    variations.set(variation.id, {
      ...meta,
      openingId: opening.id,
      lineIds: definedLines.map((line) => line.id).filter((id) => lines.has(id)),
      childIds: childrenOf.get(variation.id) ?? [],
      depth: Math.max(0, depthOf(variation.id)),
      startKey: start.key,
      startPly: start.ply,
      specificKeys: allSpecific(variation.id),
    })
  }

  // ----- cross-reference checks -------------------------------------------
  for (const line of lines.values()) {
    const target = line.endpoint.transposesTo
    if (line.endpoint.kind === 'transposition') {
      const variation = target === undefined ? undefined : variations.get(target)
      if (variation === undefined) issue(`line ${line.id}`, `Transposition endpoint names unknown variation "${target ?? ''}".`)
      else if (!variation.specificKeys.has(line.endKey)) {
        issue(`line ${line.id}`, `Transposition endpoint does not reach a position of ${variation.id}.`)
      }
    } else if (target !== undefined) {
      issue(`line ${line.id}`, 'transposesTo is only valid for transposition endpoints.')
    }
  }
  // Every node must be reachable from the start position (no orphans).
  const reachable = new Set<OpeningPositionKey>([startKey])
  const queue: OpeningPositionKey[] = [startKey]
  while (queue.length > 0) {
    const key = queue.shift()!
    for (const edgeId of nodes.get(key)?.outgoing ?? []) {
      const to = edges.get(edgeId)?.to
      if (to !== undefined && !reachable.has(to)) {
        reachable.add(to)
        queue.push(to)
      }
    }
  }
  const insideOpening = new Set<OpeningPositionKey>([rootKey])
  const rootQueue: OpeningPositionKey[] = [rootKey]
  while (rootQueue.length > 0) {
    const key = rootQueue.shift()!
    for (const edgeId of nodes.get(key)?.outgoing ?? []) {
      const to = edges.get(edgeId)?.to
      if (to !== undefined && !insideOpening.has(to)) {
        insideOpening.add(to)
        rootQueue.push(to)
      }
    }
  }
  if (!nodes.has(rootKey)) issue(`opening ${opening.id}`, 'No line reaches the opening root position.')
  for (const node of nodes.values()) {
    node.isApproach = !insideOpening.has(node.key)
    if (!reachable.has(node.key)) issue(`position ${node.key}`, 'Orphan position (not reachable from the start).')
    if (openingPositionKey(node.fen) !== node.key) issue(`position ${node.key}`, 'Stored FEN does not match its key.')
  }

  const frozenNodes = new Map<OpeningPositionKey, PositionNode>()
  for (const node of nodes.values()) {
    frozenNodes.set(node.key, {
      key: node.key,
      fen: node.fen,
      turn: node.turn,
      ply: node.ply,
      isApproach: node.isApproach,
      variationIds: node.variationIds,
      outgoing: [...node.outgoing],
      incoming: [...node.incoming],
      endpointLineIds: node.endpointLineIds,
    })
  }
  const frozenEdges = new Map<string, MoveEdge>()
  for (const edge of edges.values()) frozenEdges.set(edge.id, edge)

  return {
    graph: { opening, rootKey, startKey, nodes: frozenNodes, edges: frozenEdges, variations, lines },
    issues,
  }
}

function trustedKey(fen: string): OpeningPositionKey {
  const key = openingPositionKey(fen)
  if (key === null) throw new Error(`chess.js produced an invalid FEN: ${fen}`)
  return key
}
