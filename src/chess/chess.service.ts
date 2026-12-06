import { Chess } from 'chess.js'
import type { Move } from 'chess.js'
import { errorMessage, fail, ok } from './chess.types'
import type {
  ChessResult,
  Color,
  GameSnapshot,
  LegalMove,
  MoveInput,
  MoveRecord,
  PositionStatus,
  Square,
} from './chess.types'
import { toUci } from './notation.utils'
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
  private records: MoveRecord[]
  private redoStack: MoveRecord[]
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
    this.redoStack = []
    this.cursor = 0
    this.snapshot = this.buildSnapshot()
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

  /** PGN of the whole live timeline (not just the displayed position). */
  exportPgn(): string {
    for (const [key, value] of Object.entries(this.headers)) {
      if (!RESERVED_HEADERS.has(key)) this.chess.setHeader(key, value)
    }
    const result = pgnResultFor(this.liveStatus())
    if (result !== null) this.chess.setHeader('Result', result)
    return this.chess.pgn()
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

  // ------------------------------------------------------------------ moves

  /** Plays a move on the LIVE position. Rejected moves never change the state. */
  move(input: MoveInput): ChessResult<GameSnapshot> {
    if (this.cursor !== this.records.length) {
      return fail('NOT_LIVE', 'Return to the latest position before making a move.')
    }
    if (this.liveStatus().isGameOver) {
      return fail('GAME_OVER', 'The game is over.')
    }

    let executed: Move
    try {
      executed = applyInput(this.chess, input)
    } catch {
      return this.explainRejectedMove(input)
    }

    this.records.push(createMoveRecord(executed, computePositionStatus(this.chess)))
    this.redoStack = []
    this.cursor = this.records.length
    this.refresh()
    return ok(this.snapshot)
  }

  /** Removes the latest live move (and returns the view to the live position). */
  undo(): ChessResult<GameSnapshot> {
    const record = this.records.pop()
    if (record === undefined) return fail('NOTHING_TO_UNDO', 'There is no move to undo.')
    if (this.chess.undo() === null) {
      this.records.push(record)
      return fail('NOTHING_TO_UNDO', 'The move could not be undone.')
    }
    this.redoStack.push(record)
    this.cursor = this.records.length
    this.refresh()
    return ok(this.snapshot)
  }

  /** Restores the most recently undone move. */
  redo(): ChessResult<GameSnapshot> {
    const record = this.redoStack.pop()
    if (record === undefined) return fail('NOTHING_TO_REDO', 'There is no move to redo.')
    try {
      applyInput(this.chess, record)
    } catch (error) {
      this.redoStack = []
      return fail('ILLEGAL_MOVE', `The move could not be redone: ${errorMessage(error, 'unknown error')}`)
    }
    this.records.push(record)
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

  private explainRejectedMove(input: MoveInput): ChessResult<GameSnapshot> {
    const piece = this.chess.get(input.from)
    if (piece === undefined) {
      return fail('ILLEGAL_MOVE', `There is no piece on ${input.from}.`)
    }
    const turn = this.chess.turn()
    if (piece.color !== turn) {
      return fail('WRONG_TURN', `It is ${turn === 'w' ? 'White' : 'Black'}'s turn.`)
    }
    const candidates = this.chess.moves({ verbose: true, square: input.from })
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
    this.records = records
    this.redoStack = []
    this.cursor = records.length
    this.refresh()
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
    })
  }
}