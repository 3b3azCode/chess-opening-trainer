// @vitest-environment node
/**
 * Puzzle results sync: the pure rules (puzzles-sync.ts) and rounds between two devices through a
 * real PostgreSQL (PGlite) with every migration and RLS.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import type { DataPort } from '@/cloud/auth.port'
import { mergeRecord, planPuzzleSync, puzzleFromRow, puzzleRow } from '@/cloud/puzzles-sync'
import type { PuzzleRecord, PuzzleRecords } from '@/puzzles/puzzle.progress'
import type { TestDatabase } from './helpers/database'
import { createTestDatabase } from './helpers/database'
import { pgliteData } from './helpers/pglite-data'

const T = 1_765_000_000_000
const failed = (at: number): PuzzleRecord => ({ first: 'failed', at, solvedAt: null })
const solved = (at: number, solvedAt = at): PuzzleRecord => ({ first: 'solved', at, solvedAt })
const upgraded = (at: number, solvedAt: number): PuzzleRecord => ({ first: 'failed', at, solvedAt })

describe('puzzle sync rules', () => {
  it('keeps the earlier first attempt and the earliest clean solve', () => {
    expect(mergeRecord(failed(T), solved(T + 10))).toEqual(upgraded(T, T + 10))
    expect(mergeRecord(solved(T + 10), failed(T))).toEqual(upgraded(T, T + 10))
    expect(mergeRecord(upgraded(T, T + 50), upgraded(T + 5, T + 20))).toEqual(upgraded(T, T + 20))
    expect(mergeRecord(undefined, failed(T))).toEqual(failed(T))
    // On a tie the stored copy stays, as in the database.
    const stored = solved(T)
    expect(mergeRecord(stored, failed(T))).toBe(stored)
  })

  it('pulls what the account has, pushes what it lacks, and is the same object when nothing changed', () => {
    const local: PuzzleRecords = { a: failed(T), b: solved(T + 1) }
    const remote: PuzzleRecords = { a: solved(T + 5), c: failed(T + 2) }
    const plan = planPuzzleSync(local, remote)
    expect(plan.merged).toEqual({ a: upgraded(T, T + 5), b: solved(T + 1), c: failed(T + 2) })
    expect(Object.fromEntries(plan.push)).toEqual({ a: upgraded(T, T + 5), b: solved(T + 1) })
    const again = planPuzzleSync(plan.merged, plan.merged)
    expect(again.merged).toBe(plan.merged)
    expect(again.push).toEqual([])
  })

  it('round-trips a row and skips malformed rows', () => {
    const record = upgraded(T, T + 60_000)
    expect(puzzleFromRow(puzzleRow('x', record))).toEqual(record)
    expect(puzzleFromRow({ first_result: 'won', first_at: new Date(T).toISOString(), solved_at: null })).toBeNull()
    expect(puzzleFromRow({ first_result: 'solved', first_at: new Date(T).toISOString(), solved_at: null })).toBeNull()
    expect(puzzleFromRow({ first_result: 'failed', first_at: 'yesterday', solved_at: null })).toBeNull()
  })
})

describe('puzzle sync on the database', () => {
  let t: TestDatabase
  let data: DataPort
  let ana: string
  let ben: string

  /** One device's sync round, as in the sync store: fetch, merge, push. */
  async function round(userId: string, device: PuzzleRecords): Promise<PuzzleRecords> {
    const remote = await data.fetchPuzzleResults(userId)
    if (!remote.ok) throw new Error(remote.error)
    const plan = planPuzzleSync(device, remote.value ?? {})
    if (plan.push.length > 0) {
      const pushed = await data.pushPuzzleResults(userId, plan.push)
      if (!pushed.ok) throw new Error(pushed.error)
    }
    return plan.merged
  }

  beforeEach(async () => {
    t = await createTestDatabase()
    data = pgliteData(t)
    ana = await t.createUser('ana@example.test')
    ben = await t.createUser('ben@example.test')
  }, 60_000)

  it('brings two devices to the same results, whatever order they sync in', async () => {
    let laptop: PuzzleRecords = { a: failed(T), b: solved(T + 1_000) }
    let phone: PuzzleRecords = { a: solved(T + 5_000), c: failed(T + 2_000) }
    laptop = await round(ana, laptop)
    phone = await round(ana, phone)
    laptop = await round(ana, laptop)
    const expected = { a: upgraded(T, T + 5_000), b: solved(T + 1_000), c: failed(T + 2_000) }
    expect(laptop).toEqual(expected)
    expect(phone).toEqual(expected)
    const remote = await data.fetchPuzzleResults(ana)
    expect(remote.ok && remote.value).toEqual(expected)
    // Another round uploads nothing.
    expect(planPuzzleSync(phone, remote.ok ? (remote.value ?? {}) : {}).push).toEqual([])
  })

  it('keeps accounts apart', async () => {
    await round(ana, { a: solved(T) })
    const other = await data.fetchPuzzleResults(ben)
    expect(other.ok && other.value).toEqual({})
  })
})
