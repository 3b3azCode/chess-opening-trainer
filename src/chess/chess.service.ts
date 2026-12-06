import { Chess } from 'chess.js'
import type { Move } from 'chess.js'
import { errorMessage, fail, ok } from './chess.types'
import type {
  ChessResult,
  Color,
  GameSnapshot,
  LegalMove,
  MoveTreeView,
  TreeNodeView,
  MoveInput,
  MoveRecord,
  PositionStatus,
  Square,
} from './chess.types'
import { toUci } from './notation.utils'
import { parseRavPgn } from './pgn.rav'
import type { RavMove } from './pgn.rav'
import {
  STARTING_FEN,
  computeCaptured,
  isPromotionPiece,
  materialBalance,
  parseFenFields,
  tryCreateChess,
} from './position.utils'

const RESERVED_HEADERS: ReadonlySet<string> = new Set(['SetUp', 'FEN'])
const EMPTY_LEGAL_MOVES: readonly LegalMove[] = Object.freeze([])

function oppositeColor(color: Color): Color {
  return color === 'w' ? 'b' : 'w'
}

function computePositionStatus(chess: Chess): PositionStatus {
  const isCheck = chess.isCheck()
  if (chess.isCheckmate()) {
    return { status: 'checkmate', isCheck: true, isGameOver: true, winner: oppositeColor(chess.turn()) }
  }
  if (chess.isStalemate()) {
    return { status: 'stalemate', isCheck: false, isGameOver: true }
  }
  if (chess.isInsufficientMaterial()) {
    return { status: 'draw', isCheck, isGameOver: true, drawReason: 'insufficient-material' }
  }
  if (chess.isThreefoldRepetition()) {
    return { status: 'draw', isCheck, isGameOver: true, drawReason: 'threefold-repetition' }
  }
  if (chess.isDrawByFiftyMoves()) {
    return { status: 'draw', isCheck, isGameOver: true, drawReason: 'fifty-move-rule' }
  }
  if (isCheck) return { status: 'check', isCheck: true, isGameOver: false }
  return { status: 'ongoing', isCheck: false, isGameOver: false }
}

function applyInput(chess: Chess, input: MoveInput): Move {
  return chess.move(
    input.promotion === undefined
      ? { from: input.from, to: input.to }
      : { from: input.from, to: input.to, promotion: input.promotion },
  )
}

function toMoveInput(move: Move): MoveInput {
  return isPromotionPiece(move.promotion)
    ? { from: move.from, to: move.to, promotion: move.promotion }
    : { from: move.from, to: move.to }
}

function createMoveRecord(move: Move, statusAfter: PositionStatus): MoveRecord {
  const promotion = isPromotionPiece(move.promotion) ? move.promotion : undefined
  const record: MoveRecord = {
    san: move.san,
    uci: toUci(move.from, move.to, promotion),
    from: move.from,
    to: move.to,
    color: move.color,
    piece: move.piece,
    captured: move.captured,
    promotion,
    isEnPassant: move.isEnPassant(),
    isCastle: move.isKingsideCastle() || move.isQueensideCastle(),
    fenBefore: move.before,
    fenAfter: move.after,
    moveNumber: parseFenFields(move.before)?.fullmove ?? 1,
    statusAfter,
  }
  return Object.freeze(record)
}

function toLegalMove(move: Move): LegalMove {
  const promotion = isPromotionPiece(move.promotion) ? move.promotion : undefined
  return Object.freeze({
    from: move.from,
    to: move.to,
    san: move.san,
    uci: toUci(move.from, move.to, promotion),
    piece: move.piece,
    promotion,
    captured: move.captured,
    isEnPassant: move.isEnPassant(),
    isCastle: move.isKingsideCastle() || move.isQueensideCastle(),
  })
}

function replayTimeline(
  startFen: string,
  inputs: readonly MoveInput[],
): ChessResult<{ chess: Chess; records: MoveRecord[] }> {
  const chess = new Chess(startFen)
  const records: MoveRecord[] = []
  for (const input of inputs) {
    try {
      const move = applyInput(chess, input)
      records.push(createMoveRecord(move, computePositionStatus(chess)))
    } catch (error) {
      return fail(
        'INVALID_PGN',
        `Move ${records.length + 1} (${input.from}${input.to}) could not be replayed: ${errorMessage(error, 'unknown error')}`,
      )
    }
  }
  return ok({ chess, records })
}

/** Mutable tree node (internal). Public code only ever sees frozen TreeNodeView copies. */
interface TreeNode {
  readonly id: string
  parent: TreeNode | null
  readonly record: MoveRecord | null
  children: TreeNode[]
}

export const ROOT_NODE_ID = 'root'

/** A chess.js instance with the given records applied from startFen (keeps repetition history). */
function chessAt(startFen: string, records: readonly MoveRecord[]): Chess {
  const chess = new Chess(startFen)
  for (const record of records) applyInput(chess, record)
  return chess
}

function pgnResultFor(status: PositionStatus): string | null {
  if (status.status === 'checkmate') return status.winner === 'w' ? '1-0' : '0-1'
  if (status.isGameOver) return '1/2-1/2'
  return null
}

/**
 * The single authoritative chess game model.
 *
 * - The timeline (start FEN + move records + redo stack + cursor) is the source of truth.
 * - The internal chess.js instance only mirrors the LIVE position and is never exposed.
 * - Every public query returns immutable snapshots; failed operations never change state.
 *
 * Export semantics:
 * - getFen()      -> the DISPLAYED position (follows the cursor)
 * - getLiveFen()  -> the live (latest) position
 * - exportPgn()   -> the whole LIVE timeline, regardless of the cursor
 *
 * PGN import supports the main line and the FEN/SetUp headers. Comments and nested
 * variations are handled by chess.js's parser and are not kept by this service.
 */
export class ChessService {
  private chess: Chess
  private startFen: string
  private startTurn: Color
  private startStatus: PositionStatus
  private headers: Record<string, string>
  /** The ACTIVE LINE: records of `path` (root to a leaf). Navigation runs along it. */
  private records: MoveRecord[]
  private root: TreeNode
  private path: TreeNode[]
  private nodeCounter: number
  private treeVersion: number
  private treeView: MoveTreeView | null
  private allowBranching: boolean
  private redoStack: { node: TreeNode; index: number }[]
  private cursor: number
  private snapshot: GameSnapshot

  constructor() {
    const chess = new Chess()
    this.chess = chess
    this.startFen = chess.fen()
    this.startTurn = chess.turn()
    this.startStatus = computePositionStatus(chess)
    this.headers = {}
    this.records = []
    this.root = { id: ROOT_NODE_ID, parent: null, record: null, children: [] }
    this.path = []
    this.nodeCounter = 0
    this.treeVersion = 0
    this.treeView = null
    this.allowBranching = false
    this.redoStack = []
    this.cursor = 0
    this.snapshot = this.buildSnapshot()
  }

  // ---------------------------------------------------------------- variations

  /**
   * When true, move() on a historical position creates (or reuses) a variation instead of being
   * rejected with NOT_LIVE. Off by default so existing callers (training sessions) keep their
   * rules; analysis workspaces and training exploration turn it on.
   */
  setAllowBranching(allow: boolean): void {
    this.allowBranching = allow
  }

  get branchingAllowed(): boolean {
    return this.allowBranching
  }

  /** Immutable view of the whole move tree (cached until the tree changes). */
  getTree(): MoveTreeView {
    if (this.treeView !== null && this.treeView.version === this.treeVersion) return this.treeView
    const nodes = new Map<string, TreeNodeView>()
    const visit = (node: TreeNode, ply: number, onMain: boolean): void => {
      nodes.set(
        node.id,
        Object.freeze({
          id: node.id,
          parentId: node.parent?.id ?? null,
          record: node.record,
          children: Object.freeze(node.children.map((child) => child.id)),
          ply,
          onMainLine: onMain,
        }),
      )
      node.children.forEach((child, index) => visit(child, ply + 1, onMain && index === 0))
    }
    // Iterative guard against very deep trees is unnecessary: a game has at most a few hundred plies.
    visit(this.root, 0, true)
    this.treeView = Object.freeze({ rootId: ROOT_NODE_ID, nodes, version: this.treeVersion })
    return this.treeView
  }

  /** Makes the line through `id` active (continuing along main continuations) and shows `id`. */
  goToNode(id: string): ChessResult<GameSnapshot> {
    const node = this.findNode(id)
    if (node === null) return fail('INVALID_INDEX', `Move node ${id} does not exist.`)
    const prefix = this.pathTo(node)
    this.activate([...prefix, ...this.mainContinuation(node)], prefix.length)
    return ok(this.snapshot)
  }

  /**
   * Deletes a user-created variation (the node and everything after it). Nodes on the main line
   * (the original game) can never be deleted this way. The view moves to the branch point.
   */
  deleteBranch(id: string): ChessResult<GameSnapshot> {
    const node = this.findNode(id)
    if (node === null || node.parent === null) return fail('INVALID_INDEX', `Move node ${id} cannot be deleted.`)
    if (this.getTree().nodes.get(id)?.onMainLine === true) {
      return fail('INVALID_INDEX', 'The main line cannot be deleted; only variations can.')
    }
    const parent = node.parent
    parent.children = parent.children.filter((child) => child !== node)
    this.treeVersion += 1
    this.redoStack = []
    if (this.path.includes(node)) {
      const prefix = this.pathTo(parent)
      this.activate([...prefix, ...this.mainContinuation(parent)], prefix.length)
    } else {
      this.refresh()
    }
    return ok(this.snapshot)
  }

  private findNode(id: string): TreeNode | null {
    if (id === ROOT_NODE_ID) return this.root
    const stack: TreeNode[] = [this.root]
    while (stack.length > 0) {
      const node = stack.pop() as TreeNode
      if (node.id === id) return node
      stack.push(...node.children)
    }
    return null
  }

  private pathTo(node: TreeNode): TreeNode[] {
    const result: TreeNode[] = []
    for (let current: TreeNode | null = node; current !== null && current.parent !== null; current = current.parent) {
      result.unshift(current)
    }
    return result
  }

  private mainContinuation(node: TreeNode): TreeNode[] {
    const result: TreeNode[] = []
    for (let current = node.children[0]; current !== undefined; current = current.children[0]) result.push(current)
    return result
  }

  /** Makes `path` the active line and shows the position after `cursor` plies. */
  private activate(path: TreeNode[], cursor: number): void {
    this.path = path
    this.records = path.map((node) => node.record as MoveRecord)
    this.chess = chessAt(this.startFen, this.records)
    this.cursor = cursor
    this.refresh()
  }

  private newNode(parent: TreeNode, record: MoveRecord): TreeNode {
    this.nodeCounter += 1
    return { id: `n${this.nodeCounter}`, parent, record, children: [] }
  }

  /** Replaces the whole tree with a single line (setTimeline) or a prepared tree. */
  private installTree(root: TreeNode, path: TreeNode[]): void {
    this.root = root
    this.treeVersion += 1
    this.treeView = null
    this.path = path
  }

  // ---------------------------------------------------------------- queries

  getSnapshot(): GameSnapshot {
    return this.snapshot
  }

  /** FEN of the displayed position. */
  getFen(): string {
    return this.snapshot.fen
  }

  /** FEN of the live (latest) position. */
  getLiveFen(): string {
    return this.chess.fen()
  }

  /**
   * Legal moves in the DISPLAYED position (optionally from one square).
   * Returns [] when the game is over. Callers must still check `isLive` before
   * offering moves to the user: move() rejects moves on historical positions.
   */
  getLegalMoves(square?: Square): readonly LegalMove[] {
    if (this.snapshot.status.isGameOver) return EMPTY_LEGAL_MOVES
    const chess = this.cursor === this.records.length ? this.chess : new Chess(this.snapshot.fen)
    const moves =
      square === undefined ? chess.moves({ verbose: true }) : chess.moves({ verbose: true, square })
    return Object.freeze(moves.map(toLegalMove))
  }

  /**
   * PGN export.
   * - 'selected-line' (default): the active line from the start, regardless of the cursor.
   * - 'main-line': only the original main line (first continuation at every node).
   * - 'with-variations': the main line plus every variation as nested (...) RAV.
   * Comments and NAGs are not kept.
   */
  exportPgn(mode: 'selected-line' | 'main-line' | 'with-variations' = 'selected-line'): string {
    if (mode === 'selected-line') {
      for (const [key, value] of Object.entries(this.headers)) {
        if (!RESERVED_HEADERS.has(key)) this.chess.setHeader(key, value)
      }
      const result = pgnResultFor(this.liveStatus())
      if (result !== null) this.chess.setHeader('Result', result)
      return this.chess.pgn()
    }
    const headers: Record<string, string> = {}
    for (const [key, value] of Object.entries(this.headers)) if (!RESERVED_HEADERS.has(key)) headers[key] = value
    if (this.startFen !== STARTING_FEN) {
      headers.SetUp = '1'
      headers.FEN = this.startFen
    }
    const main = this.mainContinuation(this.root)
    const result = pgnResultFor(main.at(-1)?.record?.statusAfter ?? this.startStatus) ?? headers.Result ?? '*'
    headers.Result = result
    const lines = Object.entries(headers).map(([key, value]) => `[${key} "${value.replace(/(["\\])/g, '\\$1')}"]`)
    const out: string[] = []
    const label = (node: TreeNode, force: boolean): string => {
      const record = node.record as MoveRecord
      if (record.color === 'w') return `${record.moveNumber}. ${record.san}`
      return force || out.length === 0 ? `${record.moveNumber}... ${record.san}` : record.san
    }
    const write = (parent: TreeNode, force: boolean): void => {
      const first = parent.children[0]
      if (first === undefined) return
      out.push(label(first, force))
      if (mode === 'with-variations') {
        for (const alternative of parent.children.slice(1)) {
          out.push('(')
          out.push(label(alternative, true))
          write(alternative, false)
          out.push(')')
        }
      }
      write(first, mode === 'with-variations' && parent.children.length > 1)
    }
    write(this.root, false)
    return `${lines.join('\n')}\n\n${out.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')')} ${result}`.trimEnd()
  }

  // ------------------------------------------------------------- game setup

  /** Standard starting position; clears moves, redo history and PGN headers. */
  newGame(): GameSnapshot {
    this.setTimeline(new Chess(), STARTING_FEN, {}, [])
    return this.snapshot
  }

  /** Back to this session's initial position (custom FEN or standard); clears moves and redo. */
  restart(): GameSnapshot {
    this.setTimeline(new Chess(this.startFen), this.startFen, this.headers, [])
    return this.snapshot
  }

  /** Starts a new session from a FEN. A rejected FEN leaves the current game untouched. */
  loadFen(fen: string): ChessResult<GameSnapshot> {
    const created = tryCreateChess(fen)
    if (!created.ok) return created
    this.setTimeline(created.value, created.value.fen(), {}, [])
    return ok(this.snapshot)
  }

  /** Imports a PGN main line. A rejected PGN leaves the current game untouched. */
  loadPgn(pgn: string): ChessResult<GameSnapshot> {
    if (pgn.trim().length === 0) return fail('INVALID_PGN', 'PGN is empty.')

    const rav = parseRavPgn(pgn)
    if (rav.ok && rav.value.moves.length > 0) {
      const imported = this.importRav(rav.value.headers, rav.value.moves)
      if (!imported.ok) return imported
      return ok(this.snapshot)
    }

    const parser = new Chess()
    try {
      parser.loadPgn(pgn)
    } catch (error) {
      return fail('INVALID_PGN', `Invalid PGN: ${errorMessage(error, 'it could not be parsed.')}`)
    }

    const parsedMoves = parser.history({ verbose: true })
    const first = parsedMoves[0]
    const startFen = first !== undefined ? first.before : parser.fen()
    const replay = replayTimeline(startFen, parsedMoves.map(toMoveInput))
    if (!replay.ok) return replay

    this.setTimeline(replay.value.chess, startFen, { ...parser.getHeaders() }, replay.value.records)
    return ok(this.snapshot)
  }

  /** Builds a move tree from parsed RAV moves. Nothing changes unless every move is legal. */
  private importRav(
    headers: Readonly<Record<string, string>>,
    moves: readonly RavMove[],
  ): ChessResult<true> {
    const startFen = headers.FEN !== undefined && headers.SetUp !== '0' ? headers.FEN : STARTING_FEN
    const created = tryCreateChess(startFen)
    if (!created.ok) return created
    const normalizedStart = created.value.fen()
    const root: TreeNode = { id: ROOT_NODE_ID, parent: null, record: null, children: [] }
    let counter = 0
    let failure: string | null = null
    const addLine = (parent: TreeNode, line: readonly RavMove[]): void => {
      let current = parent
      for (const move of line) {
        if (failure !== null) return
        const records = this.pathTo(current).map((node) => node.record as MoveRecord)
        let record: MoveRecord
        try {
          const chess = chessAt(normalizedStart, records)
          const executed = chess.move(move.san)
          record = createMoveRecord(executed, computePositionStatus(chess))
        } catch (error) {
          failure = `Move "${move.san}" after ${records.length} plies is illegal: ${errorMessage(error, 'unknown error')}`
          return
        }
        counter += 1
        const node: TreeNode = { id: `n${counter}`, parent: current, record, children: [] }
        const existing = current.children.find((child) => child.record?.uci === record.uci)
        if (existing !== undefined) {
          // Duplicate branch in the file: reuse it instead of creating a second copy.
          addAlternatives(current, move)
          current = existing
          continue
        }
        current.children.push(node)
        addAlternatives(current, move)
        current = node
      }
    }
    const addAlternatives = (parent: TreeNode, move: RavMove): void => {
      for (const alternative of move.alternatives) addLine(parent, alternative)
    }
    addLine(root, moves)
    if (failure !== null) return fail('INVALID_PGN', failure)

    const newHeaders = { ...headers }
    delete newHeaders.FEN
    delete newHeaders.SetUp
    this.startFen = normalizedStart
    this.startTurn = new Chess(normalizedStart).turn()
    this.startStatus = computePositionStatus(new Chess(normalizedStart))
    this.headers = newHeaders
    this.nodeCounter = counter
    this.redoStack = []
    const main = this.mainContinuation(root)
    this.installTree(root, main)
    this.activate(main, main.length)
    return ok(true)
  }

  // ------------------------------------------------------------------ moves

  /**
   * Plays a move on the displayed position. On the live position it extends the active line.
   * On a historical position it is rejected (NOT_LIVE) unless branching is allowed, in which
   * case it plays the move as a variation (or switches to the existing child with the same move).
   * Rejected moves never change the state.
   */
  move(input: MoveInput): ChessResult<GameSnapshot> {
    const live = this.cursor === this.records.length
    if (!live && !this.allowBranching) {
      return fail('NOT_LIVE', 'Return to the latest position before making a move.')
    }
    if (this.snapshot.status.isGameOver) {
      return fail('GAME_OVER', 'The game is over.')
    }

    const position = live ? this.chess : chessAt(this.startFen, this.records.slice(0, this.cursor))
    let executed: Move
    try {
      executed = applyInput(position, input)
    } catch {
      return this.explainRejectedMove(position, input)
    }

    const record = createMoveRecord(executed, computePositionStatus(position))
    const parent = this.cursor === 0 ? this.root : (this.path[this.cursor - 1] as TreeNode)
    const existing = parent.children.find((child) => child.record?.uci === record.uci)
    this.redoStack = []
    if (existing !== undefined) {
      const prefix = this.path.slice(0, this.cursor)
      this.activate([...prefix, existing, ...this.mainContinuation(existing)], this.cursor + 1)
      return ok(this.snapshot)
    }
    const node = this.newNode(parent, record)
    parent.children.push(node)
    this.treeVersion += 1
    this.path = [...this.path.slice(0, this.cursor), node]
    this.records = this.path.map((item) => item.record as MoveRecord)
    this.chess = live ? this.chess : position
    this.cursor = this.records.length
    this.refresh()
    return ok(this.snapshot)
  }

  /** Removes the latest move of the active line (its leaf) and returns the view to live. */
  undo(): ChessResult<GameSnapshot> {
    const node = this.path[this.path.length - 1]
    if (node === undefined || node.parent === null) return fail('NOTHING_TO_UNDO', 'There is no move to undo.')
    if (this.chess.undo() === null) return fail('NOTHING_TO_UNDO', 'The move could not be undone.')
    const index = node.parent.children.indexOf(node)
    node.parent.children.splice(index, 1)
    this.treeVersion += 1
    this.redoStack.push({ node, index })
    this.path = this.path.slice(0, -1)
    this.records = this.records.slice(0, -1)
    this.cursor = this.records.length
    this.refresh()
    return ok(this.snapshot)
  }

  /** Restores the most recently undone move. */
  redo(): ChessResult<GameSnapshot> {
    const entry = this.redoStack.pop()
    if (entry === undefined) return fail('NOTHING_TO_REDO', 'There is no move to redo.')
    try {
      applyInput(this.chess, entry.node.record as MoveRecord)
    } catch (error) {
      this.redoStack = []
      return fail('ILLEGAL_MOVE', `The move could not be redone: ${errorMessage(error, 'unknown error')}`)
    }
    const parent = entry.node.parent as TreeNode
    parent.children.splice(entry.index, 0, entry.node)
    this.treeVersion += 1
    this.path = [...this.path, entry.node]
    this.records = [...this.records, entry.node.record as MoveRecord]
    this.cursor = this.records.length
    this.refresh()
    return ok(this.snapshot)
  }

  // ------------------------------------------------------------- navigation
  // Navigation only moves the cursor. It never deletes moves from the timeline.

  /** index = number of plies applied (0 = start position, moves.length = live). */
  goTo(index: number): ChessResult<GameSnapshot> {
    if (!Number.isInteger(index) || index < 0 || index > this.records.length) {
      return fail('INVALID_INDEX', `Position ${index} does not exist in this game.`)
    }
    this.cursor = index
    this.refresh()
    return ok(this.snapshot)
  }

  goToStart(): GameSnapshot {
    return this.moveCursor(0)
  }

  goToPrevious(): GameSnapshot {
    return this.moveCursor(Math.max(0, this.cursor - 1))
  }

  goToNext(): GameSnapshot {
    return this.moveCursor(Math.min(this.records.length, this.cursor + 1))
  }

  goToLive(): GameSnapshot {
    return this.moveCursor(this.records.length)
  }

  // --------------------------------------------------------------- internals

  private moveCursor(index: number): GameSnapshot {
    this.cursor = index
    this.refresh()
    return this.snapshot
  }

  private liveStatus(): PositionStatus {
    return this.records.at(-1)?.statusAfter ?? this.startStatus
  }

  private explainRejectedMove(chess: Chess, input: MoveInput): ChessResult<GameSnapshot> {
    const piece = chess.get(input.from)
    if (piece === undefined) {
      return fail('ILLEGAL_MOVE', `There is no piece on ${input.from}.`)
    }
    const turn = chess.turn()
    if (piece.color !== turn) {
      return fail('WRONG_TURN', `It is ${turn === 'w' ? 'White' : 'Black'}'s turn.`)
    }
    const candidates = chess.moves({ verbose: true, square: input.from })
    const needsPromotion =
      input.promotion === undefined &&
      candidates.some((candidate) => candidate.to === input.to && candidate.promotion !== undefined)
    if (needsPromotion) {
      return fail('PROMOTION_REQUIRED', 'Choose a piece to promote to.')
    }
    return fail('ILLEGAL_MOVE', `${input.from}${input.to} is not a legal move in this position.`)
  }

  private setTimeline(
    chess: Chess,
    startFen: string,
    headers: Record<string, string>,
    records: MoveRecord[],
  ): void {
    const startChess = new Chess(startFen)
    this.chess = chess
    this.startFen = startFen
    this.startTurn = startChess.turn()
    this.startStatus = computePositionStatus(startChess)
    this.headers = headers
    this.nodeCounter = 0
    const root: TreeNode = { id: ROOT_NODE_ID, parent: null, record: null, children: [] }
    const path: TreeNode[] = []
    let parent = root
    for (const record of records) {
      const node = this.newNode(parent, record)
      parent.children.push(node)
      path.push(node)
      parent = node
    }
    this.installTree(root, path)
    this.records = records
    this.redoStack = []
    this.cursor = records.length
    this.refresh()
  }

  /** True when the first `count` nodes of the active line are all main-line nodes. */
  private isMainLinePath(count: number): boolean {
    for (let index = 0; index < count; index += 1) {
      const node = this.path[index] as TreeNode
      if ((node.parent as TreeNode).children[0] !== node) return false
    }
    return true
  }

  private hasVariations(): boolean {
    const stack: TreeNode[] = [this.root]
    while (stack.length > 0) {
      const node = stack.pop() as TreeNode
      if (node.children.length > 1) return true
      stack.push(...node.children)
    }
    return false
  }

  private refresh(): void {
    this.snapshot = this.buildSnapshot()
  }

  private buildSnapshot(): GameSnapshot {
    const last = this.cursor === 0 ? null : (this.records[this.cursor - 1] ?? null)
    const fen = last === null ? this.startFen : last.fenAfter
    const status = last === null ? this.startStatus : last.statusAfter
    const turn: Color = last === null ? this.startTurn : oppositeColor(last.color)
    const isStandardStart = this.startFen === STARTING_FEN

    return Object.freeze({
      startFen: this.startFen,
      isStandardStart,
      fen,
      turn,
      moves: Object.freeze([...this.records]),
      cursor: this.cursor,
      isLive: this.cursor === this.records.length,
      lastMove: last,
      status,
      canUndo: this.records.length > 0,
      canRedo: this.redoStack.length > 0,
      captured: computeCaptured(this.records, this.cursor, isStandardStart),
      materialBalance: materialBalance(fen),
      headers: Object.freeze({ ...this.headers }),
      nodeIds: Object.freeze(this.path.map((node) => node.id)),
      nodeId: this.cursor === 0 ? ROOT_NODE_ID : (this.path[this.cursor - 1]?.id ?? ROOT_NODE_ID),
      lineKind: this.isMainLinePath(this.cursor) ? 'main' : 'variation',
      hasVariations: this.hasVariations(),
      treeVersion: this.treeVersion,
    })
  }
}