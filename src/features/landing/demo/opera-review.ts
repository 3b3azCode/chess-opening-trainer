/**
 * Recorded result of a REAL review, shown by the landing page's Game Review demo: the app's own
 * review pipeline (src/review, algorithm version 2) and its Stockfish build analysed Morphy's
 * "Opera Game" (Paris 1858, public domain; SAMPLE_GAME_PGN) on 2026-12-11. Nothing here is
 * invented or tuned: re-running the review in the app gives the same kind of result (small
 * differences between runs come from multi-threaded search).
 */
import type { WhiteScore } from '@/engine/engine.types'
import type { MoveCategory } from '@/review/review.types'

export const OPERA_REVIEW_META = {
  engine: 'Stockfish 19 Full, multi-threaded (WASM)',
  threads: 6,
  hashMb: 128,
  depth: 16,
  verifyDepth: 20,
  algorithmVersion: 2,
  date: '2026-12-11',
} as const

/** Game accuracy (Lichess method) as reported by the review summary. */
export const OPERA_ACCURACY = { w: 96, b: 78.2 } as const

/** [played SAN, category, engine's best SAN] per ply, in game order. */
export const OPERA_MOVES: readonly (readonly [string, MoveCategory, string])[] = [
  ['e4', 'book', 'e4'],
  ['e5', 'book', 'e5'],
  ['Nf3', 'book', 'Nf3'],
  ['d6', 'book', 'Nc6'],
  ['d4', 'book', 'd4'],
  ['Bg4', 'good', 'Nf6'],
  ['dxe5', 'best', 'dxe5'],
  ['Bxf3', 'inaccuracy', 'Nc6'],
  ['Qxf3', 'best', 'Qxf3'],
  ['dxe5', 'best', 'dxe5'],
  ['Bc4', 'inaccuracy', 'Qb3'],
  ['Nf6', 'mistake', 'Qf6'],
  ['Qb3', 'great', 'Qb3'],
  ['Qe7', 'best', 'Bc5'],
  ['Nc3', 'good', 'Qxb7'],
  ['c6', 'best', 'c6'],
  ['Bg5', 'best', 'Bg5'],
  ['b5', 'mistake', 'Kd8'],
  ['Nxb5', 'great', 'Nxb5'],
  ['cxb5', 'inaccuracy', 'Qb4+'],
  ['Bxb5+', 'best', 'Bxb5+'],
  ['Nbd7', 'best', 'Nbd7'],
  ['O-O-O', 'best', 'O-O-O'],
  ['Rd8', 'excellent', 'Rb8'],
  ['Rxd7', 'best', 'Rxd7'],
  ['Rxd7', 'excellent', 'Nxd7'],
  ['Rd1', 'best', 'Rd1'],
  ['Qe6', 'excellent', 'Qb4'],
  ['Bxd7+', 'best', 'Bxd7+'],
  ['Nxd7', 'good', 'Qxd7'],
  ['Qb8+', 'best', 'Qb8+'],
  ['Nxb8', 'best', 'Nxb8'],
  ['Rd8#', 'best', 'Rd8#'],
]

/** Evaluation after k plies (index 0 = start), White's perspective. */
export const OPERA_EVALS: readonly WhiteScore[] = [
  { kind: 'cp', cp: 31 },
  { kind: 'cp', cp: 24 },
  { kind: 'cp', cp: 18 },
  { kind: 'cp', cp: 24 },
  { kind: 'cp', cp: 59 },
  { kind: 'cp', cp: 62 },
  { kind: 'cp', cp: 96 },
  { kind: 'cp', cp: 126 },
  { kind: 'cp', cp: 215 },
  { kind: 'cp', cp: 192 },
  { kind: 'cp', cp: 225 },
  { kind: 'cp', cp: 132 },
  { kind: 'cp', cp: 319 },
  { kind: 'cp', cp: 341 },
  { kind: 'cp', cp: 323 },
  { kind: 'cp', cp: 275 },
  { kind: 'cp', cp: 295 },
  { kind: 'cp', cp: 298 },
  { kind: 'cp', cp: 565 },
  { kind: 'cp', cp: 581 },
  { kind: 'cp', cp: 848 },
  { kind: 'cp', cp: 798 },
  { kind: 'cp', cp: 830 },
  { kind: 'cp', cp: 858 },
  { kind: 'cp', cp: 881 },
  { kind: 'cp', cp: 861 },
  { kind: 'cp', cp: 878 },
  { kind: 'cp', cp: 883 },
  { kind: 'cp', cp: 1228 },
  { kind: 'cp', cp: 1194 },
  { kind: 'mate', moves: 2, winner: 'w' },
  { kind: 'mate', moves: 1, winner: 'w' },
  { kind: 'mate', moves: 1, winner: 'w' },
  { kind: 'mate', moves: 0, winner: 'w' },
]
