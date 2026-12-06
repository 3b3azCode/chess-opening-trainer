/**
 * TrainingSession: one training run with its OWN ChessService (the authoritative timeline of
 * this session; never shared with the analysis board or the explorer).
 *
 * Guarantees
 * - Every phase change goes through the state machine (training.state-machine.ts).
 * - Rejected attempts never enter the timeline; the position on the board stays the training
 *   position. Accepted moves are committed by the session itself.
 * - Stable ids: session id, attempt ids (`<session>:a<n>`), visit ids (`<session>:v<n>`).
 * - A generation counter invalidates timers and engine callbacks on restart, rewind, end and
 *   dispose: no opponent move, classification or scoring can leak into a newer state.
 * - One record per attempt; a position's outcome is fixed when it is answered (navigation or
 *   Learn rewinds cannot change already recorded results).
 *
 * Framework-free: React talks to it through `subscribe` / `getState` and the action methods.
 */
import { ChessService, parseUci, previewMove } from '@/chess'
import type { Color, MoveInput } from '@/chess'
import type { MoveEdge } from '@/openings/opening.types'
import { openingPositionKey, requireOpeningPositionKey } from '@/openings/position-key'
import type { OpeningPositionKey } from '@/openings/position-key'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { MoveClassifierPort } from './engine-classifier'
import { feedbackForAttempt } from './feedback.service'
import { buildHint, MAX_HINT_LEVEL } from './hint.service'
import { PENDING_ENGINE, UNAVAILABLE_ENGINE } from './move-classification.service'
import { ACCEPTED_VERDICTS } from './move-classification.types'
import type { ClassifiedMove, EngineClassification, RepertoireVerdict } from './move-classification.types'
import { chooseOpponentMove } from './opponent.strategy'
import { seededRandom } from './random'
import type { RandomSource } from './random'
import { TrainingGraph, validateAttempt } from './repertoire.validator'
import type { ScopedMove } from './repertoire.validator'
import { defaultTeachingLine, scopeVariationIds, variationStartPath } from './training.config'
import { acceptsPlayerMove, canTransition, isFinished } from './training.state-machine'
import type {
  AttemptRecord,
  CompletionReason,
  DecisionView,
  HintContent,
  PositionOutcome,
  PositionRecord,
  RoundEnd,
  RoundResult,
  TeachingMove,
  TrainingConfig,
  TrainingPhase,
  TrainingState,
} from './training.types'

export interface TimerPort {
  set(callback: () => void, ms: number): unknown
  clear(handle: unknown): void
}

export interface TrainingSessionDeps {
  readonly repertoire: RepertoireService
  /** Engine classification (optional; training works fully without it). */
  readonly classifier?: MoveClassifierPort | null
  /** Named opening position lookup (lichess dataset), when loaded. */
  readonly isBookPosition?: (fen: string) => boolean
  readonly random?: RandomSource
  readonly now?: () => number
  readonly timers?: TimerPort
  /** Session id factory (tests). */
  readonly createId?: () => string
}

export type TrainingListener = (state: TrainingState) => void

const defaultTimers: TimerPort = {
  set: (callback, ms) => setTimeout(callback, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
}

let sessionCounter = 0
const defaultId = (): string => `s${Date.now().toString(36)}${(++sessionCounter).toString(36)}`

/** Safety cap for "all lines" sessions (rounds); the user can always end earlier. */
const ALL_LINES_ROUND_FACTOR = 3

export class TrainingSession {
  readonly chess = new ChessService()
  readonly repertoire: RepertoireService
  readonly graph: TrainingGraph
  private readonly deps: TrainingSessionDeps
  private readonly random: RandomSource
  private readonly now: () => number
  private readonly timers: TimerPort
  private readonly createId: () => string
  private readonly listeners = new Set<TrainingListener>()
  private state: TrainingState
  private generation = 0
  private timer: unknown = null
  private attemptSeq = 0
  private visitSeq = 0
  private opponentSeq = 0
  private pausedAt: number | null = null
  private completedTerminals = new Set<OpeningPositionKey>()
  private targetTerminals: ReadonlySet<OpeningPositionKey> | null = null
  /** Learn mode: an accepted alternative waiting for "follow this move". */
  private pendingAlternative: { attemptId: string; move: MoveInput } | null = null
  private disposed = false

  constructor(config: TrainingConfig, deps: TrainingSessionDeps) {
    this.deps = deps
    this.repertoire = deps.repertoire
    this.random = deps.random ?? (config.seed === undefined ? Math.random : seededRandom(config.seed))
    this.now = deps.now ?? Date.now
    this.timers = deps.timers ?? defaultTimers
    this.createId = deps.createId ?? defaultId
    const scopeIds =
      config.mode === 'review'
        ? [...new Set((config.reviewItems ?? []).flatMap((item) => item.variationIds))]
        : scopeVariationIds(this.repertoire, config.scope)
    this.graph = new TrainingGraph(this.repertoire, scopeIds, { trainingSide: config.side, includeTraps: config.includeTraps })
    this.state = this.initialState(config)
  }

  // ---------------------------------------------------------------- public API

  getState(): TrainingState {
    return this.state
  }

  subscribe(listener: TrainingListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** idle → first round. Idempotent. */
  start(): void {
    if (this.disposed || this.state.phase !== 'idle') return
    if (this.state.config.length.kind === 'all-lines' && this.state.config.mode !== 'review') {
      this.targetTerminals = this.graph.reachableTerminals(requireOpeningPositionKey(this.repertoire.opening.startFen))
    }
    this.beginRound(1)
  }

  /** A move request from the board. Returns true when it was committed to the timeline. */
  attemptMove(move: MoveInput): boolean {
    if (!this.canPlay()) return false
    const decision = this.state.decision!
    const snapshot = this.chess.getSnapshot()
    const legal = this.chess.getLegalMoves(move.from).filter((candidate) => candidate.to === move.to)
    if (legal.length === 0) return false
    if (legal.some((candidate) => candidate.promotion !== undefined) && move.promotion === undefined) return false
    const preview = previewMove(snapshot.fen, move)
    if (!preview.ok) return false
    const { san, uci, fenAfter } = preview.value

    const config = this.state.config
    const followingLine = this.onTargetLine()
    const lineMove = followingLine ? this.state.targetLine!.plies[snapshot.moves.length] : undefined
    const validation = validateAttempt({
      graph: this.graph,
      keyBefore: decision.key,
      uci,
      fenAfter,
      isBookPosition: this.deps.isBookPosition,
      expectedUci: lineMove === undefined ? undefined : [lineMove.uci],
    })
    let verdict: RepertoireVerdict = validation.verdict
    // In review mode the reviewed position is the whole task: any accepted move solves it.
    if (config.mode === 'review' && verdict === 'repertoire-alternative') verdict = 'repertoire-primary'
    const accepted = ACCEPTED_VERDICTS.has(verdict)
    const learnDetour = config.mode === 'learn' && accepted && verdict !== 'repertoire-primary'
    const commit = accepted && !learnDetour

    const visit = this.currentVisit()
    const attemptId = `${this.state.sessionId}:a${++this.attemptSeq}`
    const priorWrong = visit === null ? 0 : visit.attemptIds.length
    const attempt: AttemptRecord = {
      attemptId,
      visitId: decision.visitId,
      uci,
      san,
      from: move.from,
      to: move.to,
      verdict,
      accepted,
      committed: commit,
      hintLevel: visit?.hintLevel ?? 0,
      at: this.now(),
    }
    const classification: ClassifiedMove = {
      sessionId: this.state.sessionId,
      attemptId,
      positionKey: decision.key,
      color: config.side,
      san,
      uci,
      from: move.from,
      to: move.to,
      repertoire: verdict,
      engine: this.engineEnabled() ? PENDING_ENGINE : UNAVAILABLE_ENGINE,
      committed: commit,
    }
    const feedback = feedbackForAttempt({
      graph: this.graph,
      validation: { ...validation, verdict },
      attemptId,
      san,
      variationIds: this.preferredVariations(),
      mainSan: decision.recommended.san,
      committed: commit,
      independent: priorWrong === 0 && (visit?.hintLevel ?? 0) === 0,
    })
    this.requestEngine(attemptId, snapshot, uci, fenAfter, !accepted)

    if (!commit) {
      if (learnDetour) this.pendingAlternative = { attemptId, move }
      this.patch({
        phase: this.next('feedback'),
        feedback,
        rejected: learnDetour ? null : { attemptId, from: move.from, to: move.to, san },
        attempts: [...this.state.attempts, attempt],
        attemptClassifications: { ...this.state.attemptClassifications, [attemptId]: classification },
        positions: this.updateVisit(decision.visitId, (record) => ({ ...record, attemptIds: [...record.attemptIds, attemptId] })),
      })
      return false
    }

    const result = this.chess.move(move)
    if (!result.ok) return false
    const ply = result.value.moves.length - 1
    this.patch({
      feedback,
      rejected: null,
      hint: null,
      attempts: [...this.state.attempts, attempt],
      attemptClassifications: { ...this.state.attemptClassifications, [attemptId]: classification },
      moves: withMove(this.state.moves, ply, classification),
      positions: this.updateVisit(decision.visitId, (record) => ({
        ...record,
        attemptIds: [...record.attemptIds, attemptId],
        outcome: resolveOutcome(record, record.attemptIds.length),
      })),
      decision: null,
    })
    if (verdict !== 'repertoire-primary' || !followingLine) this.retarget()
    this.advance()
    return true
  }

  /** Next hint level (1 to 3); level 4 is the reveal. */
  requestHint(): void {
    if (!this.canAct() || !this.state.config.hintsEnabled) return
    const visit = this.currentVisit()
    if (visit === null) return
    const level = visit.hintLevel + 1
    if (level >= MAX_HINT_LEVEL) {
      this.reveal()
      return
    }
    this.showHint(level)
  }

  /** Shows the recommended move. The position then no longer counts as independent. */
  reveal(): void {
    if (!this.canAct()) return
    const decision = this.state.decision!
    this.showHint(MAX_HINT_LEVEL)
    this.patch({
      feedback: { kind: 'revealed', san: decision.recommended.san, note: decision.recommended.note },
      phase: this.next('awaiting-move'),
      rejected: null,
    })
  }

  /**
   * Called when engine best-move recommendations became visible while the trainee still has to
   * answer this position. The position then counts as assisted (like a revealed answer), so
   * recall accuracy stays honest. Idempotent; never changes the board or the phase.
   */
  markAssistedByEngine(): void {
    if (!this.canAct()) return
    const visit = this.currentVisit()
    if (visit === null || visit.revealed) return
    this.patch({ positions: this.updateVisit(visit.visitId, (record) => ({ ...record, revealed: true })) })
  }

  /** Learn: plays the recommended move automatically (demonstration). */
  demonstrate(): void {
    if (!this.canAct() || this.state.config.mode !== 'learn') return
    const decision = this.state.decision!
    const move = toMove(decision.recommended.uci)
    if (move === null) return
    const snapshot = this.chess.getSnapshot()
    const result = this.chess.move(move)
    if (!result.ok) return
    const ply = result.value.moves.length - 1
    this.pendingAlternative = null
    this.patch({
      feedback: { kind: 'demonstrated', san: decision.recommended.san, note: decision.recommended.note },
      rejected: null,
      hint: null,
      moves: withMove(this.state.moves, ply, this.autoClassification(snapshot.fen, decision.recommended.uci, decision.recommended.san, 'repertoire-primary')),
      positions: this.updateVisit(decision.visitId, (record) => ({ ...record, revealed: true, outcome: 'revealed' })),
      decision: null,
    })
    this.advance()
  }

  /** Learn: commit the accepted alternative the user played and continue along it. */
  followAlternative(): void {
    const pending = this.pendingAlternative
    if (pending === null || !this.canAct()) return
    const decision = this.state.decision!
    const result = this.chess.move(pending.move)
    if (!result.ok) return
    this.pendingAlternative = null
    const ply = result.value.moves.length - 1
    const stored = this.state.attemptClassifications[pending.attemptId]
    const classification = stored === undefined ? undefined : { ...stored, committed: true }
    this.patch({
      rejected: null,
      hint: null,
      feedback: this.state.feedback?.kind === 'alternative' ? { ...this.state.feedback, committed: true } : this.state.feedback,
      attemptClassifications:
        classification === undefined ? this.state.attemptClassifications : { ...this.state.attemptClassifications, [pending.attemptId]: classification },
      moves: classification === undefined ? this.state.moves : withMove(this.state.moves, ply, classification),
      attempts: this.state.attempts.map((attempt) => (attempt.attemptId === pending.attemptId ? { ...attempt, committed: true } : attempt)),
      positions: this.updateVisit(decision.visitId, (record) => ({ ...record, outcome: resolveOutcome(record, record.attemptIds.length - 1) })),
      decision: null,
    })
    this.retarget()
    this.advance()
  }

  /** Clears the feedback of a rejected attempt; the same position stays to be answered. */
  dismissFeedback(): void {
    if (this.state.phase !== 'feedback') return
    this.pendingAlternative = null
    this.patch({ phase: this.next('awaiting-move'), rejected: null })
  }

  /** After a round: start the next one. */
  nextRound(): void {
    if (this.disposed || this.state.phase !== 'round-complete') return
    this.beginRound(this.state.round + 1)
  }

  /** Learn: go back to the previous decision of the trainee and answer it again (no scoring impact). */
  repeatDecision(): void {
    if (this.disposed || this.state.config.mode !== 'learn' || isFinished(this.state.phase)) return
    const moves = this.chess.getSnapshot().moves
    let target = -1
    const current = this.state.decision?.ply ?? moves.length
    for (let index = Math.min(current, moves.length) - 1; index >= this.state.prefixPlies; index -= 1) {
      if (moves[index]?.color === this.state.config.side) {
        target = index
        break
      }
    }
    if (target < 0) return
    this.invalidate()
    // The removed moves' classifications are no longer needed.
    this.deps.classifier?.cancelAll()
    while (this.chess.getSnapshot().moves.length > target) {
      if (!this.chess.undo().ok) break
    }
    this.pendingAlternative = null
    this.patch({
      phase: this.state.phase === 'paused' ? 'paused' : this.state.phase,
      moves: this.state.moves.slice(0, target),
      decision: null,
      feedback: null,
      rejected: null,
      hint: null,
      rounds: this.state.phase === 'round-complete' ? this.state.rounds.slice(0, -1) : this.state.rounds,
    })
    this.retarget()
    this.advance(true)
  }

  pause(): void {
    const phase = this.state.phase
    if (this.disposed || phase === 'paused' || !canTransition(phase, 'paused')) return
    this.clearTimer()
    this.generation += 1
    this.pausedAt = this.now()
    this.patch({ phase: 'paused', resumePhase: phase })
  }

  resume(): void {
    if (this.disposed || this.state.phase !== 'paused') return
    const resumePhase = this.state.resumePhase ?? 'awaiting-move'
    const pausedMs = this.state.pausedMs + (this.pausedAt === null ? 0 : this.now() - this.pausedAt)
    this.pausedAt = null
    this.patch({ phase: resumePhase, resumePhase: null, pausedMs })
    // The opponent's pending reply was cancelled by pause(): schedule it again.
    if (resumePhase === 'opponent-thinking') this.advance(true)
  }

  /** The user ends the session. */
  end(): void {
    if (this.disposed || isFinished(this.state.phase) || this.state.phase === 'idle') return
    const inRound = this.state.phase !== 'round-complete'
    this.finish('user-ended', inRound ? 'abandoned' : null)
  }

  /** Stops everything: timers, engine jobs, listeners. The session cannot be used afterwards. */
  dispose(): void {
    if (this.disposed) return
    this.invalidate()
    this.deps.classifier?.cancelAll()
    this.disposed = true
    this.listeners.clear()
  }

  // ---------------------------------------------------------------- rounds

  private beginRound(round: number): void {
    this.invalidate()
    this.patch({ phase: this.next('initializing'), round, decision: null, feedback: null, rejected: null, hint: null })
    const config = this.state.config
    const review = config.mode === 'review' ? config.reviewItems?.[round - 1] : undefined
    const startFen = review?.startFen ?? this.repertoire.opening.startFen
    const loaded = this.chess.loadFen(startFen)
    if (!loaded.ok) {
      this.fail(`Invalid start position: ${loaded.error.message}`)
      return
    }
    let prefix: readonly string[] = review?.history ?? []
    if (review === undefined && config.startFrom === 'variation-start' && config.scope.kind === 'variation') {
      prefix = variationStartPath(this.repertoire, config.scope.variationId) ?? []
    }
    const moves: (ClassifiedMove | null)[] = []
    for (const uci of prefix) {
      const move = toMove(uci)
      const before = this.chess.getSnapshot().fen
      const result = move === null ? null : this.chess.move(move)
      if (result === null || !result.ok) {
        this.fail(`The stored position could not be rebuilt (move ${uci}).`)
        return
      }
      const record = result.value.moves[result.value.moves.length - 1]!
      moves.push(this.autoClassification(before, uci, record.san, record.color === config.side ? 'repertoire-primary' : 'opponent-book'))
    }
    const targetLine =
      config.mode === 'learn' || config.strategy === 'fixed'
        ? ((config.lineId === undefined ? null : this.repertoire.getLine(config.lineId)) ??
          (config.mode === 'review' ? null : defaultTeachingLine(this.repertoire, config.scope, config.side)))
        : null
    this.patch({ moves, prefixPlies: prefix.length, targetLine })
    this.retarget()
    this.advance()
  }

  /**
   * Decides what happens in the live position: the trainee's decision, the opponent's reply
   * (after the configured delay), or the end of the round.
   */
  private advance(fromRewind = false): void {
    if (this.disposed || isFinished(this.state.phase)) return
    const snapshot = this.chess.getSnapshot()
    const key = openingPositionKey(snapshot.fen)
    const config = this.state.config
    if (key === null) {
      this.fail('Invalid training position.')
      return
    }
    if (config.mode === 'review' && snapshot.moves.length > this.state.prefixPlies) {
      this.endRound('review-solved', key)
      return
    }
    const line = this.state.targetLine
    if (line !== null && this.onTargetLine(true) && snapshot.moves.length === line.plies.length) {
      this.endRound('endpoint', key, [line.id])
      return
    }
    if (snapshot.status.isGameOver) {
      this.endRound(this.graph.endpointLines(key).length > 0 ? 'endpoint' : 'no-continuation', key)
      return
    }

    if (snapshot.turn === config.side) {
      const decision = this.buildDecision(key, snapshot.fen)
      if (decision === null) {
        this.endRound(this.graph.endpointLines(key).length > 0 ? 'endpoint' : 'no-continuation', key)
        return
      }
      const visit: PositionRecord = {
        visitId: decision.visitId,
        round: this.state.round,
        ply: snapshot.moves.length,
        startFen: snapshot.startFen,
        history: snapshot.moves.map((move) => move.uci),
        fen: snapshot.fen,
        key,
        expectedSan: decision.accepted.map((move) => move.san),
        variationIds: [...new Set(decision.accepted.flatMap((move) => move.variationIds))],
        attemptIds: [],
        hintLevel: 0,
        hintsUsed: 0,
        revealed: false,
        outcome: 'unresolved',
      }
      this.patch({
        phase: this.next('awaiting-move', fromRewind),
        decision,
        positions: [...this.state.positions, visit],
        lesson: this.lessonProgress(),
      })
      if (this.engineEnabled()) {
        this.deps.classifier?.prefetch({ startFen: snapshot.startFen, history: visit.history, fen: snapshot.fen })
      }
      return
    }

    const candidates = this.graph.opponentCandidates(key)
    const choice = chooseOpponentMove(candidates, {
      strategy: config.mode === 'learn' ? 'fixed' : config.strategy,
      random: this.random,
      targetLine: this.onTargetLine() ? line : null,
      ply: snapshot.moves.length,
      terminalsAfter: (candidate) => this.graph.reachableTerminals(candidate.edge.to),
      completedTerminals: this.completedTerminals,
      mistakesByKey: this.mistakesByKey(),
      positionsAfter: (candidate) => this.positionsAfter(candidate.edge.to),
      weights: config.weights,
    })
    if (choice === null) {
      this.endRound(this.graph.endpointLines(key).length > 0 ? 'endpoint' : 'no-continuation', key)
      return
    }
    this.patch({ phase: this.next('opponent-thinking', fromRewind), decision: null, lesson: this.lessonProgress() })
    const generation = this.generation
    this.timer = this.timers.set(() => {
      this.timer = null
      if (generation !== this.generation || this.disposed || this.state.phase !== 'opponent-thinking') return
      this.playOpponent(choice)
    }, config.opponentDelayMs)
  }

  private playOpponent(choice: ScopedMove): void {
    const move = toMove(choice.edge.uci)
    const before = this.chess.getSnapshot().fen
    const result = move === null ? null : this.chess.move(move)
    if (result === null || !result.ok) {
      this.fail(`Prepared reply ${choice.edge.san} is not legal here.`)
      return
    }
    const ply = result.value.moves.length - 1
    const classification: ClassifiedMove = {
      ...this.autoClassification(before, choice.edge.uci, choice.edge.san, 'opponent-book'),
      attemptId: `${this.state.sessionId}:o${++this.opponentSeq}`,
    }
    this.patch({ moves: withMove(this.state.moves, ply, classification) })
    if (!this.onTargetLine()) this.retarget()
    this.advance()
  }

  private endRound(end: RoundEnd, key: OpeningPositionKey, extraLineIds: readonly string[] = []): void {
    const endpointLineIds = [...new Set([...extraLineIds, ...this.graph.endpointLines(key).map((line) => line.id)])]
    const actualEnd: RoundEnd = end === 'review-solved' ? end : endpointLineIds.length > 0 ? 'endpoint' : 'no-continuation'
    if (actualEnd === 'endpoint') this.completedTerminals.add(key)
    const result: RoundResult = {
      round: this.state.round,
      end: actualEnd,
      endKey: key,
      endpointLineIds,
      variationIds: this.repertoire.matchVariations(key).variations.map((variation) => variation.id),
    }
    const rounds = [...this.state.rounds, result]
    this.patch({ rounds, decision: null, lesson: this.lessonProgress() })
    const reason = this.completionReason(rounds)
    if (reason !== null) {
      this.finish(reason, null)
      return
    }
    this.patch({ phase: this.next('round-complete') })
  }

  private completionReason(rounds: readonly RoundResult[]): CompletionReason | null {
    const config = this.state.config
    if (config.mode === 'learn') return 'lesson-end'
    if (config.mode === 'review') return rounds.length >= (config.reviewItems?.length ?? 0) ? 'review-done' : null
    if (config.length.kind === 'rounds') return rounds.length >= config.length.count ? 'length-reached' : null
    const targets = this.targetTerminals
    if (targets === null) return null
    if ([...targets].every((key) => this.completedTerminals.has(key))) return 'all-lines'
    return rounds.length >= Math.max(1, targets.size) * ALL_LINES_ROUND_FACTOR ? 'length-reached' : null
  }

  private finish(reason: CompletionReason, abandoned: RoundEnd | null): void {
    this.invalidate()
    let rounds = this.state.rounds
    if (abandoned !== null && this.state.phase !== 'idle') {
      const key = openingPositionKey(this.chess.getSnapshot().fen) ?? ''
      rounds = [...rounds, { round: this.state.round, end: abandoned, endKey: key, endpointLineIds: [], variationIds: [] }]
    }
    const pausedMs = this.state.pausedMs + (this.pausedAt === null ? 0 : this.now() - this.pausedAt)
    this.pausedAt = null
    this.patch({
      phase: 'completed',
      resumePhase: null,
      completion: reason,
      endedAt: this.now(),
      pausedMs,
      rounds,
      decision: null,
      hint: null,
      rejected: null,
    })
  }

  private fail(message: string): void {
    this.invalidate()
    this.patch({ phase: 'error', error: message, decision: null })
  }

  // ---------------------------------------------------------------- decisions and hints

  private buildDecision(key: OpeningPositionKey, fen: string): DecisionView | null {
    const expected = this.graph.expectedMoves(key)
    const snapshot = this.chess.getSnapshot()
    const line = this.state.targetLine
    const lineMove = this.onTargetLine() && line !== null ? line.plies[snapshot.moves.length] : undefined
    let recommendedMove: ScopedMove | undefined
    if (lineMove !== undefined) {
      recommendedMove = expected.find((move) => move.edge.uci === lineMove.uci)
      if (recommendedMove === undefined) return null // the line continues with a move this side must not learn
    } else {
      recommendedMove = expected[0]
    }
    if (recommendedMove === undefined) return null
    const ordered = [recommendedMove, ...expected.filter((move) => move !== recommendedMove)]
    const accepted = ordered.map((move, index) => this.teachingMove(move, index === 0 ? 'primary' : move.role === 'primary' ? 'primary' : 'alternative'))
    const last = snapshot.moves[snapshot.moves.length - 1]
    const lastEdge = last === undefined ? null : this.edgeFor(last.fenBefore, last.uci)
    return {
      visitId: `${this.state.sessionId}:v${++this.visitSeq}`,
      ply: snapshot.moves.length,
      key,
      fen,
      recommended: accepted[0]!,
      accepted,
      opponentNote: last !== undefined && last.color !== this.state.config.side && lastEdge !== null ? this.graph.note(lastEdge, this.preferredVariations()) : null,
      opponentSan: last !== undefined && last.color !== this.state.config.side ? last.san : null,
    }
  }

  private teachingMove(move: ScopedMove, role: 'primary' | 'alternative'): TeachingMove {
    const parsed = parseUci(move.edge.uci)
    const from = parsed.ok ? parsed.value.from : ('a1' as const)
    const to = parsed.ok ? parsed.value.to : ('a1' as const)
    const preferred = this.state.targetLine === null ? move.variationIds : [this.state.targetLine.variationId, ...move.variationIds]
    return {
      uci: move.edge.uci,
      san: move.edge.san,
      from,
      to,
      role,
      note: this.graph.note(move.edge, preferred),
      variationIds: move.variationIds,
      lineIds: move.lineIds,
    }
  }

  private showHint(level: number): void {
    const decision = this.state.decision!
    const visit = this.currentVisit()!
    const snapshot = this.chess.getSnapshot()
    const moves = snapshot.moves
    const last = moves[moves.length - 1]
    const lastOpponent = last !== undefined && last.color !== this.state.config.side ? last : undefined
    const lastTrainee = [...moves].reverse().find((move) => move.color === this.state.config.side)
    const context = {
      graph: this.graph,
      fen: snapshot.fen,
      recommended: decision.recommended,
      lastOpponentEdge: lastOpponent === undefined ? null : this.edgeFor(lastOpponent.fenBefore, lastOpponent.uci),
      lastTraineeEdge: lastTrainee === undefined ? null : this.edgeFor(lastTrainee.fenBefore, lastTrainee.uci),
      variationIds: [...(this.state.targetLine === null ? [] : [this.state.targetLine.variationId]), ...decision.recommended.variationIds],
    }
    const start = Math.max(1, visit.hintLevel + 1)
    const existing: readonly HintContent[] = this.state.hint?.visitId === visit.visitId ? this.state.hint.content : []
    const content = [...existing]
    for (let current = start; current <= level; current += 1) content.push(buildHint(current, context))
    const newLevels = Math.max(0, level - visit.hintLevel)
    this.patch({
      hint: { visitId: visit.visitId, level: Math.max(level, visit.hintLevel), content },
      positions: this.updateVisit(visit.visitId, (record) => ({
        ...record,
        hintLevel: Math.max(level, record.hintLevel),
        hintsUsed: record.hintsUsed + newLevels,
        revealed: record.revealed || level >= MAX_HINT_LEVEL,
      })),
    })
  }

  // ---------------------------------------------------------------- engine

  private engineEnabled(): boolean {
    return this.state.config.engineFeedback && this.deps.classifier !== undefined && this.deps.classifier !== null
  }

  private requestEngine(attemptId: string, snapshot: ReturnType<ChessService['getSnapshot']>, uci: string, fenAfter: string, deep: boolean): void {
    if (!this.engineEnabled()) return
    const sessionId = this.state.sessionId
    this.deps.classifier!.classify(
      { position: { startFen: snapshot.startFen, history: snapshot.moves.map((move) => move.uci), fen: snapshot.fen }, uci, fenAfter, deep },
      (engine) => this.applyEngine(sessionId, attemptId, engine),
    )
  }

  /**
   * Stores a classification result if it still belongs to this session and attempt (stale
   * results are dropped). Results keep arriving after a round ends: the move is still recorded.
   */
  private applyEngine(sessionId: string, attemptId: string, engine: EngineClassification): void {
    if (this.disposed || sessionId !== this.state.sessionId) return
    const attempt = this.state.attemptClassifications[attemptId]
    if (attempt === undefined || attempt.engine.status !== 'pending') return
    const updated = { ...attempt, engine }
    const index = this.state.moves.findIndex((move) => move?.attemptId === attemptId)
    this.patch({
      attemptClassifications: { ...this.state.attemptClassifications, [attemptId]: updated },
      ...(index >= 0 ? { moves: withMove(this.state.moves, index, { ...this.state.moves[index]!, engine }) } : {}),
    })
  }

  // ---------------------------------------------------------------- helpers

  private initialState(config: TrainingConfig): TrainingState {
    return {
      sessionId: this.createId(),
      config,
      phase: 'idle',
      resumePhase: null,
      round: 0,
      targetRounds:
        config.mode === 'review'
          ? (config.reviewItems?.length ?? 0)
          : config.mode === 'learn'
            ? 1
            : config.length.kind === 'rounds'
              ? config.length.count
              : null,
      rounds: [],
      decision: null,
      feedback: null,
      hint: null,
      rejected: null,
      moves: [],
      attemptClassifications: {},
      attempts: [],
      positions: [],
      targetLine: null,
      lesson: null,
      prefixPlies: 0,
      startedAt: this.now(),
      endedAt: null,
      pausedMs: 0,
      completion: null,
      error: null,
    }
  }

  private canPlay(): boolean {
    if (!this.canAct()) return false
    const snapshot = this.chess.getSnapshot()
    return snapshot.isLive && snapshot.turn === this.state.config.side
  }

  private canAct(): boolean {
    return !this.disposed && acceptsPlayerMove(this.state.phase) && this.state.decision !== null
  }

  private next(to: TrainingPhase, lenient = false): TrainingPhase {
    const from = this.state.phase
    if (canTransition(from, to)) return to
    if (lenient) return to
    throw new Error(`Invalid training transition: ${from} → ${to}`)
  }

  private currentVisit(): PositionRecord | null {
    const visitId = this.state.decision?.visitId
    return visitId === undefined ? null : (this.state.positions.find((record) => record.visitId === visitId) ?? null)
  }

  private updateVisit(visitId: string, update: (record: PositionRecord) => PositionRecord): readonly PositionRecord[] {
    return this.state.positions.map((record) => (record.visitId === visitId ? update(record) : record))
  }

  /** True while the timeline still follows the target line (optionally including its last move). */
  private onTargetLine(allowEnd = false): boolean {
    const line = this.state.targetLine
    if (line === null) return false
    const moves = this.chess.getSnapshot().moves
    if (moves.length > line.plies.length || (!allowEnd && moves.length === line.plies.length)) return false
    if (this.chess.getSnapshot().startFen !== this.repertoire.opening.startFen) return false
    return moves.every((move, index) => line.plies[index]?.uci === move.uci)
  }

  /** After leaving the target line: follow another scope line with the same moves, or walk freely. */
  private retarget(): void {
    const config = this.state.config
    if (config.mode !== 'learn' && config.strategy !== 'fixed') return
    if (this.onTargetLine()) return
    const path = this.chess.getSnapshot().moves.map((move) => move.uci)
    const preferred = this.state.targetLine?.variationId ?? scopeVariationIds(this.repertoire, config.scope)[0]
    const candidate = this.repertoire.findLineForPath(path, preferred)
    const usable =
      candidate !== null &&
      this.graph.scope.has(candidate.variationId) &&
      candidate.plies.length > path.length &&
      !candidate.plies.some((ply) => ply.color === config.side && ply.role === 'mistake')
    this.patch({ targetLine: usable ? candidate : null })
  }

  private lessonProgress(): TrainingState['lesson'] {
    const line = this.state.targetLine
    if (this.state.config.mode !== 'learn' || line === null) return null
    const side = this.state.config.side
    const relevant = line.plies.slice(this.state.prefixPlies).filter((ply) => ply.color === side)
    const played = this.chess.getSnapshot().moves.slice(this.state.prefixPlies).filter((move) => move.color === side).length
    return { step: Math.min(played, relevant.length), total: relevant.length }
  }

  private preferredVariations(): string[] {
    const line = this.state.targetLine
    return line === null ? [...(this.state.decision?.recommended.variationIds ?? [])] : [line.variationId]
  }

  private edgeFor(fenBefore: string, uci: string): MoveEdge | null {
    const key = openingPositionKey(fenBefore)
    return key === null ? null : this.repertoire.getEdge(`${key}|${uci}`)
  }

  private autoClassification(fenBefore: string, uci: string, san: string, verdict: RepertoireVerdict): ClassifiedMove {
    const move = toMove(uci)!
    return {
      sessionId: this.state.sessionId,
      attemptId: `${this.state.sessionId}:auto${++this.opponentSeq}`,
      positionKey: openingPositionKey(fenBefore) ?? '',
      color: fenBefore.split(/\s+/)[1] === 'b' ? 'b' : ('w' as Color),
      san,
      uci,
      from: move.from,
      to: move.to,
      repertoire: verdict,
      engine: UNAVAILABLE_ENGINE,
      committed: true,
    }
  }

  private mistakesByKey(): Map<OpeningPositionKey, number> {
    const counts = new Map<OpeningPositionKey, number>()
    const wrong = new Set(this.state.attempts.filter((attempt) => !attempt.accepted).map((attempt) => attempt.visitId))
    for (const record of this.state.positions) {
      if (wrong.has(record.visitId) || record.hintLevel > 0) counts.set(record.key, (counts.get(record.key) ?? 0) + 1)
    }
    return counts
  }

  private positionsAfter(key: OpeningPositionKey): Set<OpeningPositionKey> {
    const seen = new Set<OpeningPositionKey>()
    const stack = [key]
    while (stack.length > 0 && seen.size < 500) {
      const current = stack.pop()!
      if (seen.has(current)) continue
      seen.add(current)
      const turn = this.repertoire.getNode(current)?.turn ?? 'w'
      for (const move of this.graph.continuations(current, turn)) stack.push(move.edge.to)
    }
    return seen
  }

  /** Cancels the pending opponent timer and invalidates every scheduled callback. */
  private invalidate(): void {
    this.generation += 1
    this.clearTimer()
  }

  private clearTimer(): void {
    if (this.timer !== null) this.timers.clear(this.timer)
    this.timer = null
  }

  private patch(changes: Partial<TrainingState>): void {
    this.state = { ...this.state, ...changes }
    for (const listener of [...this.listeners]) listener(this.state)
  }
}

function toMove(uci: string): MoveInput | null {
  const parsed = parseUci(uci)
  return parsed.ok ? parsed.value : null
}

function withMove(
  moves: readonly (ClassifiedMove | null)[],
  index: number,
  move: ClassifiedMove,
): readonly (ClassifiedMove | null)[] {
  const next = moves.slice(0, Math.max(moves.length, index + 1))
  for (let i = 0; i < next.length; i += 1) if (next[i] === undefined) next[i] = null
  next[index] = move
  return next
}

/** Outcome of a position answered after `wrongBefore` rejected attempts. */
function resolveOutcome(record: PositionRecord, wrongBefore: number): PositionOutcome {
  if (record.revealed) return 'revealed'
  if (record.hintLevel > 0) return 'hinted'
  return wrongBefore > 0 ? 'after-retry' : 'first-try'
}

