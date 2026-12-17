/**
 * Cross-device sync rules (Phase 7.5.4). Pure: the sync store does the I/O.
 *
 * A sync round is: read the account (RemoteData), merge it into this device's copy of the
 * account (pull), then upload what the account lacks (push, the same plan as the import). Because
 * both directions are computed from state, a change made offline is never lost: it stays in the
 * local partition and the next successful round uploads it, whatever happened in between.
 *
 * Conflict rules (identical on both sides, and enforced again by the database functions):
 * - Session summaries: union by id (immutable).
 * - Position cards: the copy with more reviews wins, then the later review. Cards cannot be
 *   rebuilt from both histories because summaries do not carry per-position outcomes; the rule
 *   keeps the further-along schedule and never lowers a review count.
 * - Lines: max of completions and times.
 * - Settings: newest change per field (client time stamps).
 * - A progress reset drops, once per device, everything trained before it (dropProgressBefore);
 *   what was trained after it, or imported from a backup later, stays.
 */
import type { LineProgress, PositionCard, ProgressState, SessionSummary } from '@/progress/progress.types'
import { MAX_SESSION_SUMMARIES } from '@/progress/progress.types'
import type { MigrationPlan, RemoteData, RemoteLine, SyncedSettings } from './migration'
import { SETTING_KEYS, localLines, localWins, mergeLine, planMigration } from './migration'

export type SettingKey = keyof SyncedSettings
export { SETTING_KEYS }
export type SettingStamps = Partial<Record<SettingKey, number>>

/** This device's copy of the account after merging the account into it (same object if unchanged). */
export function pullProgress(local: ProgressState, remote: Pick<RemoteData, 'sessions' | 'cards' | 'lines'>): ProgressState {
  let changed = false

  const known = new Set(local.sessions.map((session) => session.id))
  const added = remote.sessions.filter((session) => !known.has(session.id))
  let sessions: readonly SessionSummary[] = local.sessions
  if (added.length > 0) {
    changed = true
    sessions = [...local.sessions, ...added].sort((a, b) => a.endedAt - b.endedAt).slice(-MAX_SESSION_SUMMARIES)
  }

  let cards: Record<string, PositionCard> | null = null
  for (const remoteCard of Object.values(remote.cards)) {
    const current = local.cards[remoteCard.id]
    // Replace only by a strictly further-along copy (a tie keeps this device's object).
    if (current !== undefined && !localWins(remoteCard, current)) continue
    cards ??= { ...local.cards }
    cards[remoteCard.id] = remoteCard
  }
  if (cards !== null) changed = true

  const merged = localLines(local)
  let lines: Record<string, LineProgress> | null = null
  let learned: Record<string, number> | null = null
  let explored: Record<string, number> | null = null
  for (const [key, remoteLine] of Object.entries(remote.lines) as Array<[string, RemoteLine]>) {
    const next = mergeLine(remoteLine, merged.get(key))
    if (next.completions > 0 && next.lastCompletedAt !== null) {
      const current = local.lines[key]
      if (current === undefined || current.completions !== next.completions || current.lastCompletedAt !== next.lastCompletedAt) {
        lines ??= { ...local.lines }
        lines[key] = { completions: next.completions, lastCompletedAt: next.lastCompletedAt }
      }
    }
    if (next.learnedAt !== null && local.learned[key] !== next.learnedAt) {
      learned ??= { ...local.learned }
      learned[key] = next.learnedAt
    }
    if ((next.exploredAt ?? null) !== null && local.explored[key] !== next.exploredAt) {
      explored ??= { ...local.explored }
      explored[key] = next.exploredAt!
    }
  }
  if (lines !== null || learned !== null || explored !== null) changed = true

  if (!changed) return local
  return {
    ...local,
    sessions,
    cards: cards ?? local.cards,
    lines: lines ?? local.lines,
    learned: learned ?? local.learned,
    explored: explored ?? local.explored,
  }
}

/** This device's progress without anything trained at or before `at` (the account was reset then). */
export function dropProgressBefore(progress: ProgressState, at: number): ProgressState {
  const after = <T>(records: Readonly<Record<string, T>>, time: (value: T) => number): Record<string, T> =>
    Object.fromEntries(Object.entries(records).filter(([, value]) => time(value) > at))
  return {
    ...progress,
    sessions: progress.sessions.filter((session) => session.endedAt > at),
    cards: after(progress.cards, (card) => card.srs.lastReviewedAt),
    lines: after(progress.lines, (line) => line.lastCompletedAt),
    learned: after(progress.learned, (time) => time),
    explored: after(progress.explored, (time) => time),
  }
}

/** What this device has that the account lacks (settings and usernames are not part of it). */
export function pushPlan(local: ProgressState, remote: RemoteData): MigrationPlan {
  return planMigration({ progress: local, settings: {}, chess: {} }, remote)
}

export interface SettingsMerge {
  /** Remote values newer than this device's: apply them locally. */
  readonly apply: SyncedSettings
  /** Local values newer than the account's: upload them with their stamps. */
  readonly push: SyncedSettings
  readonly pushStamps: SettingStamps
  /** This device's stamps after applying `apply`. */
  readonly stamps: SettingStamps
}

/**
 * Newest change per field. A field this device never changed (no stamp) is taken from the
 * account when the account has it, and is never uploaded.
 */
export function mergeSettings(local: SyncedSettings, localStamps: SettingStamps, remote: SyncedSettings, remoteStamps: SettingStamps): SettingsMerge {
  const apply: Record<string, unknown> = {}
  const push: Record<string, unknown> = {}
  const pushStamps: SettingStamps = {}
  const stamps: SettingStamps = { ...localStamps }
  for (const key of SETTING_KEYS) {
    const mine = localStamps[key]
    const theirs = remote[key] === undefined ? undefined : (remoteStamps[key] ?? 0)
    if (theirs !== undefined && (mine === undefined || theirs > mine)) {
      if (remote[key] !== local[key]) apply[key] = remote[key]
      stamps[key] = theirs
    } else if (mine !== undefined && local[key] !== undefined && (theirs === undefined || mine > theirs)) {
      push[key] = local[key]
      pushStamps[key] = mine
    }
  }
  return { apply: apply as SyncedSettings, push: push as SyncedSettings, pushStamps, stamps }
}

export const hasKeys = (value: object): boolean => Object.keys(value).length > 0
