/**
 * Recorded result of a REAL review, shown by the landing page's Game Review demo: the app's own
 * review pipeline (src/review, algorithm version 4) and its Stockfish build analysed Morphy's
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
  verifyDepth: 18,
  algorithmVersion: 4,
  date: '2026-12-13',
} as const

/** Game accuracy as reported by the review summary. */
export const OPERA_ACCURACY = { w: 96.3, b: 71.5 } as const

/** [played SAN, category, engine's best SAN] per ply, in game order. */
export const OPERA_MOVES: readonly (readonly [string, MoveCategory, string])[] = [
  ['e4', 'book', 'e4'],
  ['e5', 'book', 'e5'],
  ['Nf3', 'book', 'Nf3'],
  ['d6', 'book', 'Nc6'],
  ['d4', 'book', 'd4'],
  ['Bg4', 'good', 'exd4'],
  ['dxe5', 'best', 'dxe5'],
  ['Bxf3', 'good', 'Nc6'],
  ['Qxf3', 'best', 'Qxf3'],
  ['dxe5', 'best', 'dxe5'],
  ['Bc4', 'good', 'Qb3'],
  ['Nf6', 'inaccuracy', 'Qf6'],
  ['Qb3', 'best', 'Qb3'],
  ['Qe7', 'best', 'Qe7'],
  ['Nc3', 'excellent', 'Qxb7'],
  ['c6', 'best', 'c6'],
  ['Bg5', 'best', 'Bg5'],
  ['b5', 'mistake', 'Kd8'],
  ['Nxb5', 'great', 'Nxb5'],
  ['cxb5', 'inaccuracy', 'Qb4+'],
  ['Bxb5+', 'best', 'Bxb5+'],
  ['Nbd7', 'excellent', 'Kd8'],
  ['O-O-O', 'best', 'O-O-O'],
  ['Rd8', 'excellent', 'Rb8'],
  ['Rxd7', 'best', 'Rxd7'],
  ['Rxd7', 'excellent', 'Nxd7'],
  ['Rd1', 'best', 'Rd1'],
  ['Qe6', 'inaccuracy', 'Qb4'],
  ['Bxd7+', 'best', 'Bxd7+'],
  ['Nxd7', 'good', 'Qxd7'],
  ['Qb8+', 'best', 'Qb8+'],
  ['Nxb8', 'best', 'Nxb8'],
  ['Rd8#', 'best', 'Rd8#'],
]

/** Evaluation after k plies (index 0 = start), White's perspective. */
export const OPERA_EVALS: readonly WhiteScore[] = [
  { kind: 'cp', cp: 36 },
  { kind: 'cp', cp: 29 },
  { kind: 'cp', cp: 22 },
  { kind: 'cp', cp: 22 },
  { kind: 'cp', cp: 65 },
  { kind: 'cp', cp: 59 },
  { kind: 'cp', cp: 94 },
  { kind: 'cp', cp: 101 },
  { kind: 'cp', cp: 181 },
  { kind: 'cp', cp: 183 },
  { kind: 'cp', cp: 188 },
  { kind: 'cp', cp: 173 },
  { kind: 'cp', cp: 329 },
  { kind: 'cp', cp: 316 },
  { kind: 'cp', cp: 313 },
  { kind: 'cp', cp: 280 },
  { kind: 'cp', cp: 292 },
  { kind: 'cp', cp: 294 },
  { kind: 'cp', cp: 575 },
  { kind: 'cp', cp: 580 },
  { kind: 'cp', cp: 805 },
  { kind: 'cp', cp: 838 },
  { kind: 'cp', cp: 841 },
  { kind: 'cp', cp: 842 },
  { kind: 'cp', cp: 878 },
  { kind: 'cp', cp: 881 },
  { kind: 'cp', cp: 896 },
  { kind: 'cp', cp: 859 },
  { kind: 'cp', cp: 1215 },
  { kind: 'cp', cp: 1163 },
  { kind: 'mate', moves: 2, winner: 'w' },
  { kind: 'mate', moves: 1, winner: 'w' },
  { kind: 'mate', moves: 1, winner: 'w' },
  { kind: 'mate', moves: 0, winner: 'w' },
]
