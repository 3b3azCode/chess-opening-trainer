/**
 * Session statistics and the session result format, computed ONLY from recorded events.
 *
 * Three separate measures (never merged into one "accuracy" number):
 * - Repertoire recall accuracy = independent correct first attempts / eligible positions.
 *   Eligible: every trainee decision position that received an attempt or was revealed.
 *   Independent correct first attempt: the first attempt was accepted, with no hint and no reveal.
 * - Completion = rounds that reached a repertoire endpoint (or solved review positions) /
 *   target rounds.
 * - Engine move quality = distribution of the user's moves that Stockfish actually classified.
 * No mastery value is computed here (long-term mastery belongs to Phase 7).
 */
import type { EngineQuality } from './move-classification.types'
import { BOOK_VERDICTS } from './move-classification.types'
import type { PositionRecord, ReviewItem, TrainingState } from './training.types'

export interface SessionStats {
  readonly positions: number
  readonly attempts: number
  readonly firstAttemptCorrect: number
  readonly correctPositions: number
  readonly incorrectPositions: number
  readonly incorrectAttempts: number
  readonly acceptedAlternatives: number
  readonly outsideRepertoire: number
  readonly knownMistakes: number
  readonly hintsUsed: number
  readonly hintedPositions: number
  readonly revealed: number
  readonly bookMoves: number
  readonly engineClassified: number
  readonly engineQuality: Readonly<Record<EngineQuality, number>>
  readonly enginePending: number
  /** null when there was no eligible position. */
  readonly recallAccuracy: number | null
  readonly roundsCompleted: number
  readonly roundsIncomplete: number
  readonly targetRounds: number | null
  /** null when the session has no fixed target. */
  readonly completion: number | null
  readonly durationMs: number
  readonly completedVariationIds: readonly string[]
}

const EMPTY_QUALITY: Record<EngineQuality, number> = {
  best: 0,
  excellent: 0,
  good: 0,
  inaccuracy: 0,
  mistake: 0,
  blunder: 0,
  great: 0,
  brilliant: 0,
  'missed-win': 0,
}

type StatsInput = Pick<
  TrainingState,
  'attempts' | 'positions' | 'attemptClassifications' | 'rounds' | 'targetRounds' | 'startedAt' | 'endedAt' | 'pausedMs'
>

export function computeStats(state: StatsInput, now: number = Date.now()): SessionStats {
  const attemptsById = new Map(state.attempts.map((attempt) => [attempt.attemptId, attempt]))
  const eligible = state.positions.filter((record) => record.attemptIds.length > 0 || record.revealed)
  let firstAttemptCorrect = 0
  let correctPositions = 0
  let incorrectPositions = 0
  for (const record of eligible) {
    const first = attemptsById.get(record.attemptIds[0] ?? '')
    if (first?.accepted === true && first.hintLevel === 0 && !record.revealed) firstAttemptCorrect += 1
    // Correct position = answered right at once without help; every other eligible position needed help.
    if (record.outcome === 'first-try') correctPositions += 1
    else incorrectPositions += 1
  }

  const engineQuality: Record<EngineQuality, number> = { ...EMPTY_QUALITY }
  let engineClassified = 0
  let enginePending = 0
  let bookMoves = 0
  for (const classification of Object.values(state.attemptClassifications)) {
    if (classification.engine.status === 'classified' && classification.engine.quality !== null) {
      engineClassified += 1
      engineQuality[classification.engine.quality] += 1
    }
    if (classification.engine.status === 'pending') enginePending += 1
    if (classification.committed && BOOK_VERDICTS.has(classification.repertoire)) bookMoves += 1
  }

  const completedRounds = state.rounds.filter((round) => round.end === 'endpoint' || round.end === 'review-solved')
  const end = state.endedAt ?? now
  return {
    positions: eligible.length,
    attempts: state.attempts.length,
    firstAttemptCorrect,
    correctPositions,
    incorrectPositions,
    incorrectAttempts: state.attempts.filter((attempt) => !attempt.accepted).length,
    acceptedAlternatives: state.attempts.filter(
      (attempt) => attempt.verdict === 'repertoire-alternative' || attempt.verdict === 'transposition',
    ).length,
    outsideRepertoire: state.attempts.filter(
      (attempt) => attempt.verdict === 'book-outside-selection' || attempt.verdict === 'outside-repertoire',
    ).length,
    knownMistakes: state.attempts.filter((attempt) => attempt.verdict === 'known-mistake').length,
    hintsUsed: state.positions.reduce((sum, record) => sum + record.hintsUsed, 0),
    hintedPositions: state.positions.filter((record) => record.hintLevel > 0 && !record.revealed).length,
    revealed: state.positions.filter((record) => record.revealed).length,
    bookMoves,
    engineClassified,
    engineQuality,
    enginePending,
    recallAccuracy: eligible.length === 0 ? null : firstAttemptCorrect / eligible.length,
    roundsCompleted: completedRounds.length,
    roundsIncomplete: state.rounds.length - completedRounds.length,
    targetRounds: state.targetRounds,
    completion: state.targetRounds === null || state.targetRounds === 0 ? null : Math.min(1, completedRounds.length / state.targetRounds),
    durationMs: Math.max(0, end - state.startedAt - state.pausedMs),
    completedVariationIds: [...new Set(completedRounds.flatMap((round) => round.variationIds))],
  }
}

/** Positions to review: any wrong attempt, hint or reveal (newest first, deduplicated by position). */
export function positionsForReview(positions: readonly PositionRecord[], attemptsAccepted: (attemptId: string) => boolean): PositionRecord[] {
  const seen = new Set<string>()
  const result: PositionRecord[] = []
  for (const record of [...positions].reverse()) {
    const hadWrong = record.attemptIds.some((id) => !attemptsAccepted(id))
    if (!hadWrong && record.hintLevel === 0 && !record.revealed) continue
    if (seen.has(record.key)) continue
    seen.add(record.key)
    result.push(record)
  }
  return result
}

/** Review items rebuilt from stored data (start FEN + move history), never from a board. */
export function toReviewItems(records: readonly PositionRecord[]): ReviewItem[] {
  return records.map((record) => ({
    startFen: record.startFen,
    history: record.history,
    variationIds: record.variationIds,
    expectedSan: record.expectedSan,
  }))
}

// ------------------------------------------------------------- stored result

export const SESSION_RESULT_VERSION = 1

export interface StoredAttempt {
  readonly san: string
  readonly uci: string
  readonly verdict: string
  readonly accepted: boolean
  readonly engineQuality: EngineQuality | null
}

export interface StoredPosition {
  readonly startFen: string
  readonly history: readonly string[]
  readonly key: string
  readonly expectedSan: readonly string[]
  readonly variationIds: readonly string[]
  readonly outcome: PositionRecord['outcome']
  readonly hintLevel: number
  readonly revealed: boolean
  readonly attempts: readonly StoredAttempt[]
}

/** Versioned, bounded record of a finished session (input for Phase 7 progress tracking). */
export interface SessionResult {
  readonly version: typeof SESSION_RESULT_VERSION
  readonly id: string
  readonly openingId: string
  readonly mode: TrainingState['config']['mode']
  readonly scope: TrainingState['config']['scope']
  readonly strategy: TrainingState['config']['strategy']
  readonly startedAt: number
  readonly endedAt: number
  readonly completion: TrainingState['completion']
  readonly stats: SessionStats
  /** At most MAX_STORED_POSITIONS positions. */
  readonly positions: readonly StoredPosition[]
  /** PGN of the last round's timeline (for "open in analysis"). */
  readonly finalPgn: string
  /**
   * Lines whose repertoire endpoint was reached in this session (Phase 7). Optional so results
   * saved before Phase 7 stay valid (same version).
   */
  readonly completedLineIds?: readonly string[]
  /** Review sessions: origin of the positions (Phase 7, optional). */
  readonly reviewSource?: TrainingState['config']['reviewSource']
}

export const MAX_STORED_POSITIONS = 200

export function buildSessionResult(state: TrainingState, finalPgn: string, now: number = Date.now()): SessionResult {
  const attempts = new Map(state.attempts.map((attempt) => [attempt.attemptId, attempt]))
  return {
    version: SESSION_RESULT_VERSION,
    id: state.sessionId,
    openingId: state.config.openingId,
    mode: state.config.mode,
    scope: state.config.scope,
    strategy: state.config.strategy,
    startedAt: state.startedAt,
    endedAt: state.endedAt ?? now,
    completion: state.completion,
    stats: computeStats(state, now),
    positions: state.positions.slice(-MAX_STORED_POSITIONS).map((record) => ({
      startFen: record.startFen,
      history: record.history,
      key: record.key,
      expectedSan: record.expectedSan,
      variationIds: record.variationIds,
      outcome: record.outcome,
      hintLevel: record.hintLevel,
      revealed: record.revealed,
      attempts: record.attemptIds.flatMap((id) => {
        const attempt = attempts.get(id)
        if (attempt === undefined) return []
        const engine = state.attemptClassifications[id]?.engine
        return [
          {
            san: attempt.san,
            uci: attempt.uci,
            verdict: attempt.verdict,
            accepted: attempt.accepted,
            engineQuality: engine?.status === 'classified' ? engine.quality : null,
          },
        ]
      }),
    })),
    finalPgn,
    ...(state.config.reviewSource !== undefined ? { reviewSource: state.config.reviewSource } : {}),
    completedLineIds: [
      ...new Set(state.rounds.filter((round) => round.end === 'endpoint').flatMap((round) => round.endpointLineIds)),
    ],
  }
}

/** Review items from a stored result (positions with a wrong attempt, hint or reveal). */
export function reviewItemsFromResult(result: SessionResult): ReviewItem[] {
  const seen = new Set<string>()
  const items: ReviewItem[] = []
  for (const position of [...result.positions].reverse()) {
    const needs = position.attempts.some((attempt) => !attempt.accepted) || position.hintLevel > 0 || position.revealed
    if (!needs || seen.has(position.key)) continue
    seen.add(position.key)
    items.push({ startFen: position.startFen, history: position.history, variationIds: position.variationIds, expectedSan: position.expectedSan })
  }
  return items
}

/** Review items for a mistake review of a session (wrong attempts, hints and reveals; one per position). */
export function sessionReviewItems(state: TrainingState): ReviewItem[] {
  const accepted = new Map(state.attempts.map((attempt) => [attempt.attemptId, attempt.accepted]))
  return toReviewItems(positionsForReview(state.positions, (id) => accepted.get(id) === true))
}
