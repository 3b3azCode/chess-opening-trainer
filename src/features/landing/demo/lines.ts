/** Demo lines (SAN). Each is replayed by chess.js and checked against the repertoire by tests. */

/** Giuoco Piano main line, as in src/openings/data/italian-game/giuoco-piano.ts. */
export const HERO_LINE = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4'] as const

/** Opening library demo: one line per card, all from the built-in Italian Game repertoire. */
export const LIBRARY_LINES = {
  giuocoPiano: HERO_LINE,
  twoKnights: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'],
  friedLiver: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7'],
  evans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'],
  shilling: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxe5', 'Qg5', 'Nxf7', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#'],
} as const satisfies Record<string, readonly string[]>

export type LibraryLineId = keyof typeof LIBRARY_LINES

/** Learn demo: the Fried Liver Attack; the lesson covers plies 7 to 11 (4.Ng5 … 6.Nxf7). */
export const LEARN_LINE = LIBRARY_LINES.friedLiver
export const LEARN_FIRST_PLY = 7

/** Practice demo: Giuoco Piano after 3...Bc5; a playable non-repertoire try, then the line move. */
export const PRACTICE_BASE = HERO_LINE.slice(0, 6)
export const PRACTICE_WRONG = 'h3'
export const PRACTICE_RIGHT = 'c3'
/** Opera Game key moments shown by the review demo (1-based plies). */
export const REVIEW_MOMENTS = [11, 12, 13, 18, 19, 31, 33] as const
