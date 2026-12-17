/**
 * Long-term progress state (Phase 7). Built ONLY from recorded training sessions
 * (SessionResult); nothing here is estimated or simulated.
 */
import type { OpeningPositionKey } from '@/openings/position-key'
import type { PositionOutcome, ReviewSource, ScopeSelection, TrainingMode } from '@/training/training.types'
import type { SrsState } from './srs'

export const PROGRESS_VERSION = 1

export interface CardStats {
  /** Sessions in which the position was answered (one review per session). */
  readonly reviews: number
  /** Reviews whose outcome was first-try. */
  readonly firstTry: number
  readonly afterRetry: number
  readonly hinted: number
  readonly revealed: number
  /** Wrong attempts over all visits. */
  readonly wrongAttempts: number
}

/** One trainee decision position of an opening, scheduled by the SRS. */
export interface PositionCard {
  /** `${openingId}|${key}` (transpositions share a card). */
  readonly id: string
  readonly openingId: string
  readonly key: OpeningPositionKey
  /** Latest context it was trained in: enough to rebuild a review position from data. */
  readonly startFen: string
  readonly history: readonly string[]
  readonly variationIds: readonly string[]
  readonly expectedSan: readonly string[]
  readonly srs: SrsState
  readonly stats: CardStats
  readonly lastOutcome: PositionOutcome
  /** Last time this position had a wrong attempt, a hint or a reveal (null: never). */
  readonly lastMistakeAt: number | null
}

/** Compact record of one finished session (kept longer than the 20 full session results). */
export interface SessionSummary {
  readonly id: string
  readonly openingId: string
  readonly mode: TrainingMode
  readonly reviewSource?: ReviewSource
  readonly scope: ScopeSelection
  readonly endedAt: number
  readonly durationMs: number
  readonly positions: number
  readonly firstTry: number
  readonly mistakes: number
  readonly hints: number
  readonly reveals: number
  readonly roundsCompleted: number
}

export interface LineProgress {
  readonly completions: number
  readonly lastCompletedAt: number
}

export interface ProgressState {
  readonly version: typeof PROGRESS_VERSION
  readonly cards: Readonly<Record<string, PositionCard>>
  /** Newest last, at most MAX_SESSION_SUMMARIES. */
  readonly sessions: readonly SessionSummary[]
  /** `${openingId}|${lineId}` -> completions of a repertoire endpoint of that line. */
  readonly lines: Readonly<Record<string, LineProgress>>
  /**
   * TRAIN stage: lines played to the end in the guided Learn mode (named "learned" before the
   * 2026-12-17 stage redesign): `${openingId}|${lineId}` -> last time.
   */
  readonly learned: Readonly<Record<string, number>>
  /** LEARN stage: lines read to their end in the opening explorer: `${openingId}|${lineId}` -> first time. */
  readonly explored: Readonly<Record<string, number>>
  /** Session ids already applied (idempotent re-saves), newest last, bounded. */
  readonly ingested: readonly string[]
}

export const MAX_SESSION_SUMMARIES = 500
export const MAX_INGESTED_IDS = 300

export const EMPTY_PROGRESS: ProgressState = {
  version: PROGRESS_VERSION,
  cards: {},
  sessions: [],
  lines: {},
  learned: {},
  explored: {},
  ingested: [],
}

export const cardId = (openingId: string, key: OpeningPositionKey): string => `${openingId}|${key}`
export const lineKey = (openingId: string, lineId: string): string => `${openingId}|${lineId}`
