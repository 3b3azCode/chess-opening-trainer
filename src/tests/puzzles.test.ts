import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Square } from '@/chess'
import { puzzleProgress } from '@/puzzles/puzzle.progress'
import { nextStreak, puzzleStreak, streakMilestone, streakTier } from '@/puzzles/puzzle.streak'
import { puzzleGoal } from '@/puzzles/puzzle.goal'
import { createPuzzleSession } from '@/puzzles/puzzle.session'
import { filterPuzzles, lichessPuzzleUrl, loadPuzzleSelection, openingName, pickNextPuzzle } from '@/puzzles/puzzles'
import type { Puzzle } from '@/puzzles/puzzles'

const DELAY = 100
const PUZZLES = await loadPuzzleSelection('all')
const byId = (id: string): Puzzle => PUZZLES.find((p) => p.id === id)!
const mateInOne = byId('BHvlK')
const longer = PUZZLES.find((p) => p.moves.length === 4)!

/** Plays a solver move on the board the way a drop does. */
function drop(session: ReturnType<typeof createPuzzleSession>, uci: string): string {
  return session.board.getState().tryMove(uci.slice(0, 2) as Square, uci.slice(2, 4) as Square)
}

describe('puzzle data helpers', () => {
  it('loads every puzzle with the solver opposite the side to move', () => {
    expect(PUZZLES).toHaveLength(1200)
    expect(PUZZLES.filter((p) => p.openingId === 'italian-game')).toHaveLength(600)
    expect(PUZZLES.filter((p) => p.openingId === 'caro-kann')).toHaveLength(600)
    expect(mateInOne.solver).toBe('b')
    expect(mateInOne.moves).toEqual(['d2f3', 'g5g2'])
  })

  it('filters by difficulty and theme', () => {
    const easyMates = filterPuzzles({ opening: 'all', difficulty: 'easy', theme: 'mate' }, PUZZLES)
    expect(easyMates.length).toBeGreaterThan(0)
    for (const p of easyMates) {
      expect(p.rating).toBeLessThan(1200)
      expect(p.themes).toContain('mate')
    }
    expect(filterPuzzles({ opening: 'all', difficulty: 'all', theme: 'all' }, PUZZLES)).toHaveLength(1200)
    expect(filterPuzzles({ opening: 'caro-kann', difficulty: 'all', theme: 'all' }, PUZZLES)).toHaveLength(600)
    expect(filterPuzzles({ opening: 'caro-kann', difficulty: 'hard', theme: 'all' }, PUZZLES).every((p) => p.openingId === 'caro-kann' && p.rating >= 1800)).toBe(true)
  })

  it('picks an unattempted puzzle first and never repeats the current one', () => {
    const three = PUZZLES.slice(0, 3)
    const attempted = new Set([three[1]!.id])
    expect(pickNextPuzzle(three, attempted, three[0]!.id, () => 0)!.id).toBe(three[2]!.id)
    const all = new Set(three.map((p) => p.id))
    expect(pickNextPuzzle(three, all, three[0]!.id, () => 0)!.id).toBe(three[1]!.id)
    expect(pickNextPuzzle([], all, null)).toBeNull()
  })

  it('works out each puzzle goal from the data', () => {
    expect(puzzleGoal(mateInOne)).toEqual({ kind: 'mate', moves: 1 })
    const counts: Record<string, Record<string, number>> = {}
    for (const p of PUZZLES) {
      const goal = puzzleGoal(p)
      const byKind = (counts[p.openingId] ??= {})
      byKind[goal.kind] = (byKind[goal.kind] ?? 0) + 1
      if (goal.kind === 'mate') expect(goal.moves).toBe((p.moves.length) / 2)
    }
    expect(counts).toEqual({
      'italian-game': { mate: 158, queen: 146, material: 243, best: 53 },
      'caro-kann': { mate: 139, queen: 105, material: 287, best: 69 },
    })
  })

  it('names the opening and links the Lichess puzzle', () => {
    expect(openingName('Italian_Game_Two_Knights_Defense')).toBe('Italian Game: Two Knights Defense')
    expect(openingName('Italian_Game')).toBe('Italian Game')
    expect(openingName('Caro-Kann_Defense_Advance_Variation')).toBe('Caro-Kann Defense: Advance Variation')
    expect(openingName('Caro-Kann_Defense')).toBe('Caro-Kann Defense')
    expect(lichessPuzzleUrl('BHvlK')).toBe('https://lichess.org/training/BHvlK')
  })
})

describe('puzzle session', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    puzzleProgress.getState().reload()
  })
  afterEach(() => vi.useRealTimers())

  it('plays the opponent move first and turns the board to the solver', () => {
    const session = createPuzzleSession(mateInOne, { delayMs: DELAY })
    expect(session.state.getState().phase).toBe('opponent')
    expect(session.board.getState().orientation).toBe('b')
    vi.advanceTimersByTime(DELAY)
    expect(session.state.getState()).toMatchObject({ phase: 'solving', ply: 1 })
    expect(session.board.getState().snapshot.moves).toHaveLength(1)
    session.dispose()
  })

  it('a wrong move lands, is marked, counts as a mistake and goes back after a moment', () => {
    const onFinish = vi.fn()
    const session = createPuzzleSession(mateInOne, { delayMs: DELAY, mistakeMs: 300, onFinish })
    vi.advanceTimersByTime(DELAY)
    const cues: (string | undefined)[] = []
    session.board.subscribe((state, previous) => {
      if (state.snapshot !== previous.snapshot) cues.push(session.takeSoundCue())
    })
    expect(drop(session, 'g8h8')).toBe('moved')
    expect(cues).toEqual(['puzzle-wrong'])
    expect(session.state.getState()).toMatchObject({ mistakes: 1, wrong: true, clean: false, phase: 'mistake', wrongSquare: 'h8' })
    expect(session.board.getState().snapshot.moves).toHaveLength(2)
    expect(session.board.getState().annotations).toEqual([])
    // While the wrong move is shown, the board takes no other move.
    expect(drop(session, 'g5g2')).toBe('rejected')

    vi.advanceTimersByTime(300)
    expect(session.state.getState()).toMatchObject({ phase: 'solving', wrongSquare: null, wrong: true, mistakes: 1 })
    expect(session.board.getState().snapshot.moves).toHaveLength(1)
    expect(session.board.getState().annotations).toEqual([])
    expect(drop(session, 'g5g2')).toBe('moved')
    expect(session.state.getState()).toMatchObject({ phase: 'solved', wrong: false })
    expect(onFinish).toHaveBeenCalledWith(false)
  })

  it('Show solution during a wrong move takes it back first', () => {
    const session = createPuzzleSession(mateInOne, { delayMs: DELAY })
    vi.advanceTimersByTime(DELAY)
    drop(session, 'g8h8')
    session.reveal()
    expect(session.state.getState().wrongSquare).toBeNull()
    expect(session.board.getState().snapshot.moves.map((move) => move.uci)).toEqual(['d2f3', 'g5g2'])
    session.dispose()
  })

  it('a clean solve of a longer puzzle answers each correct move', () => {
    const onFinish = vi.fn()
    const session = createPuzzleSession(longer, { delayMs: DELAY, onFinish })
    vi.advanceTimersByTime(DELAY)
    expect(drop(session, longer.moves[1]!)).not.toBe('rejected')
    expect(session.state.getState().phase).toBe('opponent')
    vi.advanceTimersByTime(DELAY)
    expect(session.state.getState()).toMatchObject({ phase: 'solving', ply: 3 })
    expect(drop(session, longer.moves[3]!)).not.toBe('rejected')
    expect(session.state.getState()).toMatchObject({ phase: 'solved', clean: true })
    expect(onFinish).toHaveBeenCalledWith(true)
  })

  it('a correct solver move cues the "correct" sound once; opponent moves and wrong attempts do not', () => {
    const session = createPuzzleSession(longer, { delayMs: DELAY })
    const cues: (string | undefined)[] = []
    session.board.subscribe((state, previous) => {
      if (state.snapshot !== previous.snapshot) cues.push(session.takeSoundCue())
    })
    vi.advanceTimersByTime(DELAY)
    expect(cues).toEqual([undefined])
    drop(session, 'a1a2')
    expect(session.takeSoundCue()).toBeUndefined()
    drop(session, longer.moves[1]!)
    expect(cues).toEqual([undefined, 'puzzle-correct'])
    expect(session.takeSoundCue()).toBeUndefined()
    vi.advanceTimersByTime(DELAY)
    expect(cues).toEqual([undefined, 'puzzle-correct', undefined])
  })

  it('a hint marks the piece to move and makes the solve not clean', () => {
    const session = createPuzzleSession(mateInOne, { delayMs: DELAY })
    vi.advanceTimersByTime(DELAY)
    session.hint()
    expect(session.board.getState().annotations).toEqual([{ kind: 'square', owner: 'hint', square: 'g5', color: 'orange' }])
    expect(session.state.getState()).toMatchObject({ hinted: true, clean: false })
    session.dispose()
  })

  it('an earlier position takes no move, and the opponent reply returns to the end', () => {
    const session = createPuzzleSession(longer, { delayMs: DELAY })
    vi.advanceTimersByTime(DELAY)
    session.board.getState().goToPrevious()
    expect(session.board.getState().snapshot.isLive).toBe(false)
    expect(drop(session, longer.moves[1]!)).toBe('rejected')
    expect(session.state.getState().mistakes).toBe(0)
    session.board.getState().goToLive()
    expect(drop(session, longer.moves[1]!)).not.toBe('rejected')
    session.board.getState().goToStart()
    vi.advanceTimersByTime(DELAY)
    expect(session.state.getState()).toMatchObject({ phase: 'solving', ply: 3 })
    expect(session.board.getState().snapshot.isLive).toBe(true)
    session.dispose()
  })

  it('reveal plays the rest of the solution', () => {
    const onFinish = vi.fn()
    const session = createPuzzleSession(longer, { delayMs: DELAY, onFinish })
    vi.advanceTimersByTime(DELAY)
    session.reveal()
    vi.advanceTimersByTime(DELAY * 5)
    expect(session.state.getState().phase).toBe('revealed')
    expect(session.board.getState().snapshot.moves).toHaveLength(longer.moves.length)
    expect(onFinish).toHaveBeenCalledWith(false)
  })
})

describe('puzzle progress', () => {
  beforeEach(() => {
    localStorage.clear()
    puzzleProgress.getState().reload()
  })

  it('keeps a solve, upgrades a failure to solved and persists', () => {
    puzzleProgress.getState().record('a', 'failed')
    puzzleProgress.getState().record('a', 'solved')
    puzzleProgress.getState().record('a', 'failed')
    puzzleProgress.getState().record('b', 'failed')
    expect(puzzleProgress.getState().results).toEqual({ a: 'solved', b: 'failed' })
    puzzleProgress.setState({ results: {}, records: {} })
    puzzleProgress.getState().reload()
    expect(puzzleProgress.getState().results).toEqual({ a: 'solved', b: 'failed' })
  })

  it('keeps the first attempt and the time of the first clean solve (for a streak later)', () => {
    puzzleProgress.getState().record('a', 'failed', 1000)
    puzzleProgress.getState().record('a', 'solved', 2000)
    puzzleProgress.getState().record('a', 'solved', 3000)
    puzzleProgress.getState().record('b', 'solved', 4000)
    expect(puzzleProgress.getState().records).toEqual({
      a: { first: 'failed', at: 1000, solvedAt: 2000 },
      b: { first: 'solved', at: 4000, solvedAt: 4000 },
    })
  })

  it('counts first-try solves in order; one miss freezes, the next solve thaws, a second miss ends it', () => {
    expect(puzzleStreak({})).toEqual({ current: 0, frozen: false, best: 0 })
    const solvedAt = (at: number) => ({ first: 'solved' as const, at, solvedAt: at })
    const failedAt = (at: number, later: number | null = null) => ({ first: 'failed' as const, at, solvedAt: later })
    // Given out of order on purpose: the order is by first attempt.
    const records = { e: solvedAt(5), a: solvedAt(1), c: failedAt(3, 30), b: solvedAt(2), d: solvedAt(4), f: solvedAt(6) }
    // a b (2) | c: frozen at 2 (a later clean retry does not count) | d thaws, no gain | e f (4)
    expect(puzzleStreak(records)).toEqual({ current: 4, frozen: false, best: 4 })
    expect(puzzleStreak({ ...records, g: failedAt(7) })).toEqual({ current: 4, frozen: true, best: 4 })
    expect(puzzleStreak({ ...records, g: failedAt(7), h: failedAt(8) })).toEqual({ current: 0, frozen: false, best: 4 })
    // A miss with no run going changes nothing.
    expect(nextStreak({ current: 0, frozen: false, best: 3 }, false)).toEqual({ current: 0, frozen: false, best: 3 })
  })

  it('levels the flame up at 10, 25, 50, 75 and 100, with a board burst at each stage', () => {
    expect([1, 9, 10, 24, 25, 49, 50, 75, 99, 100, 250].map(streakTier)).toEqual([0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 5])
    expect([1, 2, 3, 4, 5, 6, 10, 15, 20, 25, 30, 50, 75, 100, 150, 200].map(streakMilestone)).toEqual([
      null, null, 'panel', null, 'panel', null, 'board', 'panel', 'panel', 'board', 'panel', 'board', 'board', 'board', 'panel', 'board',
    ])
  })

  it('reads results saved by version 1 (no times)', () => {
    localStorage.setItem('cot.puzzles', JSON.stringify({ version: 1, results: { a: 'solved', b: 'failed', c: 'nonsense' } }))
    puzzleProgress.getState().reload()
    expect(puzzleProgress.getState().results).toEqual({ a: 'solved', b: 'failed' })
    expect(puzzleProgress.getState().records.a).toEqual({ first: 'solved', at: 0, solvedAt: 0 })
  })
})
