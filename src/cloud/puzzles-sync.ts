/**
 * Puzzle results sync rules (pure). The same rules as merge_puzzle_results in the database, so a
 * round converges whatever the order of devices:
 * - the earlier first attempt wins (outcome and time together; on a tie the stored copy stays);
 * - solved_at is the earliest known clean solve (null only when neither side solved it).
 */
import type { PuzzleRecord, PuzzleRecords } from '@/puzzles/puzzle.progress'
import { isPuzzleRecord } from '@/puzzles/puzzle.progress'

export interface PuzzleRow {
  readonly puzzle_id: string
  readonly first_result: 'solved' | 'failed'
  readonly first_at: string
  readonly solved_at: string | null
}

function earliest(a: number | null, b: number | null): number | null {
  if (a === null) return b
  if (b === null) return a
  return Math.min(a, b)
}

/** One puzzle: `stored` is the copy that stays on a tie. */
export function mergeRecord(stored: PuzzleRecord | undefined, incoming: PuzzleRecord | undefined): PuzzleRecord | undefined {
  if (stored === undefined) return incoming
  if (incoming === undefined) return stored
  const firstFrom = incoming.at < stored.at ? incoming : stored
  const solvedAt = earliest(stored.solvedAt, incoming.solvedAt)
  if (firstFrom === stored && solvedAt === stored.solvedAt) return stored
  return { first: firstFrom.first, at: firstFrom.at, solvedAt }
}

const same = (a: PuzzleRecord | undefined, b: PuzzleRecord | undefined): boolean =>
  a !== undefined && b !== undefined && a.first === b.first && a.at === b.at && a.solvedAt === b.solvedAt

export interface PuzzleSyncPlan {
  /** This device's copy after the pull; the same object when nothing changed. */
  readonly merged: PuzzleRecords
  /** What the account lacks or has further behind. */
  readonly push: readonly (readonly [string, PuzzleRecord])[]
}

export function planPuzzleSync(local: PuzzleRecords, remote: PuzzleRecords): PuzzleSyncPlan {
  let merged: Record<string, PuzzleRecord> | null = null
  const push: (readonly [string, PuzzleRecord])[] = []
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const next = mergeRecord(remote[id], local[id])!
    if (!same(next, local[id])) (merged ??= { ...local })[id] = next
    if (!same(next, remote[id])) push.push([id, next])
  }
  return { merged: merged ?? local, push }
}

export function puzzleRow(id: string, record: PuzzleRecord): PuzzleRow {
  return {
    puzzle_id: id,
    first_result: record.first,
    first_at: new Date(record.at).toISOString(),
    solved_at: record.solvedAt === null ? null : new Date(record.solvedAt).toISOString(),
  }
}

/** A row read back from the account; malformed rows are skipped (null). */
export function puzzleFromRow(row: { first_result: unknown; first_at: unknown; solved_at: unknown }): PuzzleRecord | null {
  const at = typeof row.first_at === 'string' ? Date.parse(row.first_at) : NaN
  const solvedAt = row.solved_at === null ? null : typeof row.solved_at === 'string' ? Date.parse(row.solved_at) : NaN
  const record = { first: row.first_result, at, solvedAt }
  return isPuzzleRecord(record) ? record : null
}
