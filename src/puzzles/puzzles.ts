/**
 * Opening puzzles from the Lichess puzzle database (CC0), one file per opening, selected by
 * scripts/import-lichess-puzzles.mjs. Framework-free: data, filters and the choice of the next puzzle.
 * The page shows every opening's puzzles mixed together.
 */
import caroKann from './data/caro-kann.json'
import italianGame from './data/italian-game.json'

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

/** Opening id -> its puzzle file. Adding an opening's puzzles: import its file and add it here. */
export const PUZZLE_SETS: Readonly<Record<string, { readonly puzzles: readonly unknown[] }>> = {
  'italian-game': italianGame,
  'caro-kann': caroKann,
}

export const PUZZLES: readonly Puzzle[] = Object.freeze(
  Object.entries(PUZZLE_SETS).flatMap(([openingId, set]) =>
    (set.puzzles as Row[]).map(([id, fen, moves, rating, themes, opening]) =>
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
  ),
)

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

export function filterPuzzles(filter: PuzzleFilter, puzzles: readonly Puzzle[] = PUZZLES): readonly Puzzle[] {
  return puzzles.filter((puzzle) => matchesFilter(puzzle, filter))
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
