/**
 * Applies finished sessions to the progress state. Pure: returns a new state.
 *
 * Rules:
 * - Learn sessions are not recall tests: they never schedule cards (see recordLessonLine).
 * - Each position (card) gets ONE review per session, graded by its WORST answered visit in that
 *   session ("wrong anywhere in the session counts as wrong"). Unresolved visits are ignored.
 * - A session id is applied once; re-saves of the same session (late engine classifications) are
 *   ignored because outcomes never change after the session ended.
 */
import type { SessionResult, StoredPosition } from '@/training/session-summary.service'
import type { PositionOutcome } from '@/training/training.types'
import type { Grade } from './srs'
import { gradeOf, schedule, worseGrade } from './srs'
import type { CardStats, PositionCard, ProgressState, SessionSummary } from './progress.types'
import { MAX_INGESTED_IDS, MAX_SESSION_SUMMARIES, cardId, lineKey } from './progress.types'

const EMPTY_STATS: CardStats = { reviews: 0, firstTry: 0, afterRetry: 0, hinted: 0, revealed: 0, wrongAttempts: 0 }

const hadMistake = (position: StoredPosition): boolean =>
  position.attempts.some((attempt) => !attempt.accepted) || position.hintLevel > 0 || position.revealed

interface Aggregate {
  grade: Grade | null
  outcome: PositionOutcome
  last: StoredPosition
  wrongAttempts: number
  mistake: boolean
}

function bumpStats(stats: CardStats, outcome: PositionOutcome, wrongAttempts: number): CardStats {
  return {
    reviews: stats.reviews + 1,
    firstTry: stats.firstTry + (outcome === 'first-try' ? 1 : 0),
    afterRetry: stats.afterRetry + (outcome === 'after-retry' ? 1 : 0),
    hinted: stats.hinted + (outcome === 'hinted' ? 1 : 0),
    revealed: stats.revealed + (outcome === 'revealed' ? 1 : 0),
    wrongAttempts: stats.wrongAttempts + wrongAttempts,
  }
}

export function summarize(result: SessionResult): SessionSummary {
  const s = result.stats
  return {
    id: result.id,
    openingId: result.openingId,
    mode: result.mode,
    ...(result.reviewSource !== undefined ? { reviewSource: result.reviewSource } : {}),
    scope: result.scope,
    endedAt: result.endedAt,
    durationMs: Math.max(0, s.durationMs),
    positions: s.positions,
    firstTry: s.firstAttemptCorrect,
    mistakes: s.incorrectAttempts,
    hints: s.hintedPositions,
    reveals: s.revealed,
    roundsCompleted: s.roundsCompleted,
  }
}

export function applySession(state: ProgressState, result: SessionResult): ProgressState {
  if (result.mode === 'learn' || state.ingested.includes(result.id)) return state
  const now = result.endedAt

  // Group answered visits by card.
  const byCard = new Map<string, Aggregate>()
  for (const position of result.positions) {
    const grade = gradeOf(position.outcome)
    if (grade === null) continue
    const id = cardId(result.openingId, position.key)
    const wrong = position.attempts.filter((attempt) => !attempt.accepted).length
    const previous = byCard.get(id)
    if (previous === undefined) {
      byCard.set(id, { grade, outcome: position.outcome, last: position, wrongAttempts: wrong, mistake: hadMistake(position) })
    } else {
      const worse = worseGrade(previous.grade, grade)
      byCard.set(id, {
        grade: worse,
        outcome: worse === previous.grade ? previous.outcome : position.outcome,
        last: position,
        wrongAttempts: previous.wrongAttempts + wrong,
        mistake: previous.mistake || hadMistake(position),
      })
    }
  }

  const cards: Record<string, PositionCard> = { ...state.cards }
  for (const [id, aggregate] of byCard) {
    if (aggregate.grade === null) continue
    const existing = cards[id]
    const position = aggregate.last
    cards[id] = {
      id,
      openingId: result.openingId,
      key: position.key,
      startFen: position.startFen,
      history: position.history,
      variationIds: position.variationIds,
      expectedSan: position.expectedSan,
      srs: schedule(existing?.srs ?? null, aggregate.grade, now),
      stats: bumpStats(existing?.stats ?? EMPTY_STATS, aggregate.outcome, aggregate.wrongAttempts),
      lastOutcome: aggregate.outcome,
      lastMistakeAt: aggregate.mistake ? now : (existing?.lastMistakeAt ?? null),
    }
  }

  const lines = { ...state.lines }
  for (const lineId of result.completedLineIds ?? []) {
    const key = lineKey(result.openingId, lineId)
    lines[key] = { completions: (lines[key]?.completions ?? 0) + 1, lastCompletedAt: now }
  }

  const sessions = [...state.sessions.filter((session) => session.id !== result.id), summarize(result)]
    .sort((a, b) => a.endedAt - b.endedAt)
    .slice(-MAX_SESSION_SUMMARIES)

  return {
    ...state,
    cards,
    lines,
    sessions,
    ingested: [...state.ingested, result.id].slice(-MAX_INGESTED_IDS),
  }
}

/** Applies several results oldest first (used to migrate the stored session history). */
export function applySessions(state: ProgressState, results: readonly SessionResult[]): ProgressState {
  return [...results].sort((a, b) => a.endedAt - b.endedAt).reduce(applySession, state)
}

/** LEARN stage: a line read to its end in the explorer. The first time is kept (reading it again changes nothing). */
export function recordExploredLine(state: ProgressState, openingId: string, lineId: string, now: number): ProgressState {
  const key = lineKey(openingId, lineId)
  if (state.explored[key] !== undefined) return state
  return { ...state, explored: { ...state.explored, [key]: now } }
}

/** Records a Learn line studied to its end (no SRS scheduling: Learn shows the answers). */
export function recordLessonLine(state: ProgressState, openingId: string, lineId: string, now: number): ProgressState {
  return { ...state, learned: { ...state.learned, [lineKey(openingId, lineId)]: now } }
}
