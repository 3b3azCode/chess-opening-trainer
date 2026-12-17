/**
 * Opening puzzles from the Lichess puzzle database (CC0), one file per opening, selected by
 * scripts/import-lichess-puzzles.mjs. Framework-free: data, filters and the choice of the next puzzle.
 * Each opening's file is its own chunk, fetched the first time it is needed (loadPuzzleSelection),
 * so the page never downloads openings the player did not choose.
 */

export interface Puzzle {
  readonly id: string
  /** The position BEFORE the opponent's first move (as in the Lichess file). */
  readonly fen: string
  /** UCI moves: the opponent's move first, then the solver's moves and the replies. */
  readonly moves: readonly string[]
  readonly rating: number
  readonly themes: readonly string[]
  /** Lichess opening tag, e.g. "Italian_Game_Two_Knights_Defense". */
  readonly opening: string
  /** The repertoire opening this puzzle belongs to, e.g. "italian-game". */
  readonly openingId: string
  /** The side that solves the puzzle (the side NOT to move in `fen`). */
  readonly solver: 'w' | 'b'
}

type Row = [id: string, fen: string, moves: string, rating: number, themes: string, opening: string]

/**
 * Opening id -> its puzzle file, loaded on demand (one chunk per opening). Adding an opening's
 * puzzles: build its file with the import script and add a line here (and its name in puzzles.en/ar).
 */
const PUZZLE_FILES: Readonly<Record<string, () => Promise<{ default: { readonly puzzles: readonly unknown[] } }>>> = {
  'italian-game': () => import('./data/italian-game.json'),
  'caro-kann': () => import('./data/caro-kann.json'),
}

/** The openings that have puzzles, in display order. */
export const PUZZLE_OPENINGS: readonly string[] = Object.keys(PUZZLE_FILES)

/** "all" or one opening id. */
export type PuzzleOpening = 'all' | string

export function parsePuzzles(openingId: string, rows: readonly unknown[]): readonly Puzzle[] {
  return Object.freeze(
    (rows as Row[]).map(([id, fen, moves, rating, themes, opening]) =>
      Object.freeze({
        id,
        fen,
        moves: Object.freeze(moves.split(' ')),
        rating,
        themes: Object.freeze(themes.split(' ')),
        opening,
        openingId,
        solver: fen.split(' ')[1] === 'w' ? 'b' : 'w',
      } satisfies Puzzle),
    ),
  )
}

const loaded = new Map<string, Promise<readonly Puzzle[]>>()

/** One opening's puzzles; fetched once, then served from memory. */
export function loadPuzzles(openingId: string): Promise<readonly Puzzle[]> {
  const file = PUZZLE_FILES[openingId]
  if (file === undefined) return Promise.resolve([])
  let pending = loaded.get(openingId)
  if (pending === undefined) {
    pending = file().then((module) => parsePuzzles(openingId, module.default.puzzles))
    // A failed download is not cached, so the next attempt tries again.
    pending.catch(() => loaded.delete(openingId))
    loaded.set(openingId, pending)
  }
  return pending
}

/** The puzzles of one opening, or of every opening (in PUZZLE_OPENINGS order). */
export async function loadPuzzleSelection(opening: PuzzleOpening): Promise<readonly Puzzle[]> {
  const ids = opening === 'all' ? PUZZLE_OPENINGS : PUZZLE_OPENINGS.filter((id) => id === opening)
  return (await Promise.all(ids.map(loadPuzzles))).flat()
}

export type Difficulty = 'all' | 'easy' | 'medium' | 'hard'

/** Rating ranges of the difficulty choice (the data covers 600 to 2599). */
export const DIFFICULTY_RANGE: Record<Exclude<Difficulty, 'all'>, readonly [number, number]> = {
  easy: [600, 1199],
  medium: [1200, 1799],
  hard: [1800, 2599],
}

/** Tactical motifs offered as a filter: the common Lichess themes of this selection. */
export const THEME_FILTERS = [
  'mate',
  'fork',
  'pin',
  'sacrifice',
  'discoveredAttack',
  'kingsideAttack',
  'attackingF2F7',
  'deflection',
  'attraction',
  'trappedPiece',
] as const
export type ThemeFilter = 'all' | (typeof THEME_FILTERS)[number]

export interface PuzzleFilter {
  /** Which opening's puzzles are loaded; difficulty and theme then filter them. */
  readonly opening: PuzzleOpening
  readonly difficulty: Difficulty
  readonly theme: ThemeFilter
}

export function matchesFilter(puzzle: Puzzle, filter: PuzzleFilter): boolean {
  if (filter.difficulty !== 'all') {
    const [low, high] = DIFFICULTY_RANGE[filter.difficulty]
    if (puzzle.rating < low || puzzle.rating > high) return false
  }
  return filter.theme === 'all' || puzzle.themes.includes(filter.theme)
}

export function filterPuzzles(filter: PuzzleFilter, puzzles: readonly Puzzle[]): readonly Puzzle[] {
  return puzzles.filter((puzzle) => (filter.opening === 'all' || puzzle.openingId === filter.opening) && matchesFilter(puzzle, filter))
}

/**
 * The next puzzle: one not yet attempted when there is any, otherwise any other one; never the
 * current puzzle when another exists. `random` is injectable for tests.
 */
export function pickNextPuzzle(
  candidates: readonly Puzzle[],
  attempted: ReadonlySet<string>,
  currentId: string | null,
  random: () => number = Math.random,
): Puzzle | null {
  const others = candidates.filter((puzzle) => puzzle.id !== currentId)
  const pool = others.filter((puzzle) => !attempted.has(puzzle.id))
  const from = pool.length > 0 ? pool : others.length > 0 ? others : candidates
  if (from.length === 0) return null
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))] ?? null
}

/**
 * "Italian_Game_Two_Knights_Defense" -> "Italian Game: Two Knights Defense",
 * "Caro-Kann_Defense_Advance_Variation" -> "Caro-Kann Defense: Advance Variation" (Lichess names, CC0).
 */
export function openingName(tag: string): string {
  const words = tag.split('_')
  const family = words.slice(0, 2).join(' ')
  const rest = words.slice(2).join(' ')
  return rest.length > 0 ? `${family}: ${rest}` : family
}

export function lichessPuzzleUrl(id: string): string {
  return `https://lichess.org/training/${id}`
}
