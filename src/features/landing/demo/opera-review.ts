/**
 * Recorded result of a REAL review, shown by the landing page's Game Review demo: the app's own
 * review pipeline (src/review, algorithm version 3) and its Stockfish build analysed Morphy's
 * "Opera Game" (Paris 1858, public domain; SAMPLE_GAME_PGN) on 2026-12-13. Nothing here is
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
  algorithmVersion: 3,
  date: '2026-12-13',
} as const

/** Game accuracy as reported by the review summary. */
export const OPERA_ACCURACY = { w: 94.8, b: 74.6 } as const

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
  ['Bc4', 'good', 'Qb3'],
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
  ['Rd8', 'excellent', 'Qc5'],
  ['Rxd7', 'best', 'Rxd7'],
  ['Rxd7', 'best', 'Nxd7'],
  ['Rd1', 'best', 'Rd1'],
  ['Qe6', 'good', 'Qb4'],
  ['Bxd7+', 'best', 'Bxd7+'],
  ['Nxd7', 'excellent', 'Qxd7'],
  ['Qb8+', 'best', 'Qb8+'],
  ['Nxb8', 'best', 'Nxb8'],
  ['Rd8#', 'best', 'Rd8#'],
]

/** Evaluation after k plies (index 0 = start), White's perspective. */
export const OPERA_EVALS: readonly WhiteScore[] = [
  { kind: 'cp', cp: 30 },
  { kind: 'cp', cp: 34 },
  { kind: 'cp', cp: 39 },
  { kind: 'cp', cp: 29 },
  { kind: 'cp', cp: 58 },
  { kind: 'cp', cp: 65 },
  { kind: 'cp', cp: 93 },
  { kind: 'cp', cp: 120 },
  { kind: 'cp', cp: 218 },
  { kind: 'cp', cp: 204 },
  { kind: 'cp', cp: 197 },
  { kind: 'cp', cp: 146 },
  { kind: 'cp', cp: 301 },
  { kind: 'cp', cp: 351 },
  { kind: 'cp', cp: 311 },
  { kind: 'cp', cp: 280 },
  { kind: 'cp', cp: 286 },
  { kind: 'cp', cp: 295 },
  { kind: 'cp', cp: 564 },
  { kind: 'cp', cp: 582 },
  { kind: 'cp', cp: 822 },
  { kind: 'cp', cp: 812 },
  { kind: 'cp', cp: 810 },
  { kind: 'cp', cp: 823 },
  { kind: 'cp', cp: 829 },
  { kind: 'cp', cp: 880 },
  { kind: 'cp', cp: 849 },
  { kind: 'cp', cp: 871 },
  { kind: 'cp', cp: 1264 },
  { kind: 'cp', cp: 1344 },
  { kind: 'mate', moves: 2, winner: 'w' },
  { kind: 'mate', moves: 1, winner: 'w' },
  { kind: 'mate', moves: 1, winner: 'w' },
  { kind: 'mate', moves: 0, winner: 'w' },
]
