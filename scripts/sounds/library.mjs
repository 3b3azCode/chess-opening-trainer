// The sound designs of the procedural library. Every sound is a list of physical events (a piece set down,
// piece against piece, a piece slid across the board, a tuned wooden bar, a dull knock) rendered by modal
// synthesis in ./render.mjs. No samples, no recordings: everything here is original.
//
// Round 2 (2026-12-16, after the user's Sound Lab notes): hard-wood move, a capture where one piece jumps on
// the other, castling with a slide, a more alarming check, a disappointed draw, a simple "wrong".
// Approved in round 1: checkmate A, promotion A, puzzle-correct B (kept unchanged as option "Approved").
//
// Round 3 (2026-12-16): hits are now dense clouds of wooden modes (render.mjs modeCloud), not a few clean
// tones. Chess.com's sounds were the user's reference for character only; none of their audio is used.
// Approved in round 2: game-over A, puzzle-wrong A.
// Round 4: user notes: a deep wooden move, castle = move + tiny scratch, check = move + a check signal.
// Approved in round 4: move A, castle B. Round 5: capture more audible, check = clear move + threat.

/** Mode tables: [frequency Hz, amplitude, T60 s]. Wood is heavily damped, so every mode dies fast. */

/** Round 1 board (felted plate): only used by the round 1 sounds kept as approved. */
export const BOARD = [
  [163, 0.1, 0.07],
  [251, 0.18, 0.06],
  [389, 0.36, 0.05],
  [577, 0.5, 0.05],
  [812, 0.55, 0.04],
  [1127, 0.55, 0.027],
  [1583, 0.45, 0.02],
  [2236, 0.3, 0.014],
]

/** Round 1 piece (felted boxwood). */
export const PIECE = [
  [1236, 0.45, 0.032],
  [1907, 0.4, 0.024],
  [2873, 0.28, 0.016],
  [4096, 0.14, 0.01],
]

/** A wooden board on a table: a hollow box, so its mid modes ring a little longer than a felted plate's. */
export const WOOD_BOARD = [
  [188, 0.14, 0.075],
  [337, 0.32, 0.085],
  [523, 0.55, 0.08],
  [731, 0.7, 0.07],
  [958, 0.55, 0.055],
  [1342, 0.36, 0.042],
  [1871, 0.22, 0.03],
]

/** A weighted hardwood piece hitting wood directly: the clear "tock" of a real game. */
export const WOOD_PIECE = [
  [978, 0.55, 0.05],
  [1627, 0.5, 0.04],
  [2412, 0.38, 0.03],
  [3381, 0.22, 0.02],
  [4706, 0.1, 0.012],
]

/** Piece against piece: two hard wooden bodies, higher and brighter than a piece on the board. */
export const WOOD_CLICK = [
  [1388, 0.55, 0.042],
  [2193, 0.6, 0.034],
  [3176, 0.42, 0.024],
  [4512, 0.2, 0.014],
]

/** The table under the board: the subtle low resonance. */
export const THUMP = [[121, 0.12, 0.05]]

/** A dull, damped wooden block. */
export const KNOCK = [
  [292, 0.8, 0.05],
  [466, 0.6, 0.04],
  [731, 0.35, 0.028],
  [1093, 0.18, 0.018],
]

/** Partials of a tuned marimba bar (1 : 3.93 : 9.2) and of a free wooden block (1 : 2.756 : 5.404). */
export const MARIMBA = [
  [1, 1, 1],
  [3.93, 0.16, 0.32],
  [9.2, 0.04, 0.12],
]
export const BLOCK = [
  [1, 1, 1],
  [2.756, 0.32, 0.45],
  [5.404, 0.1, 0.22],
]

/** Note frequencies (equal temperament, A4 = 440 Hz). */
export const NOTE = {
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  G4: 392,
  A4: 440,
  C5: 523.25,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  G5: 783.99,
  Gs5: 830.61,
  C6: 1046.5,
  D6: 1174.66,
}

// Event helpers. `at` is the start time in seconds.
const set = (at, extra = {}) => ({ kind: 'set', at, ...extra })
const felt = (at, extra = {}) => ({ kind: 'set', at, model: 'felt', ...extra })
const click = (at, extra = {}) => ({ kind: 'click', at, ...extra })
const slide = (at, duration, extra = {}) => ({ kind: 'slide', at, duration, ...extra })
const bar = (at, pitch, extra = {}) => ({ kind: 'bar', at, pitch, ...extra })

/** Partials of a small bell (hum, prime, minor-third tierce, quint, nominal...): [ratio, level, T60 factor]. */
export const BELL = [
  [0.5, 0.35, 1],
  [1, 0.6, 0.8],
  [1.183, 0.5, 0.7],
  [1.506, 0.25, 0.6],
  [2, 1, 0.55],
  [2.514, 0.3, 0.4],
  [2.662, 0.25, 0.35],
  [3.011, 0.2, 0.3],
  [4.166, 0.12, 0.22],
]

/** Partials of a struck drum skin (circular membrane modes). */
export const MEMBRANE = [
  [1, 1, 1],
  [1.594, 0.7, 0.7],
  [2.136, 0.55, 0.55],
  [2.296, 0.45, 0.5],
  [2.653, 0.35, 0.4],
  [2.918, 0.25, 0.35],
]

/** Wooden mode clouds (see render.mjs modeCloud). Peaks: [centre Hz, gain dB, width in octaves]. */
// Round 4: fitted to measurements (2026-12-16) of a reference wooden set, analysed locally and not kept:
// energy mostly in 400 Hz to 1 kHz, main resonances near 600 and 870 Hz, fast fall above 1.3 kHz,
// about 27 dB down after 15 ms, and a soft thump near 100 Hz. Our own modes, no samples.
const MOVE_A = { seed: 7301, count: 40, low: 380, high: 4000, peaks: [[595, 12, 0.22], [880, 11, 0.18], [1250, 5, 0.2]], tilt: -9, q: 16, maxT60: 0.08 }
const MOVE_B = { seed: 7302, count: 40, low: 330, high: 3600, peaks: [[520, 12, 0.22], [790, 11, 0.18], [1120, 5, 0.2]], tilt: -11, q: 18, maxT60: 0.09 }
/** Piece against piece: brighter, a broad cluster from about 800 Hz to 2 kHz, falling fast above 2.5 kHz. */
const PIECE_ON_PIECE = { seed: 7401, count: 40, low: 950, high: 6000, peaks: [[1950, 13, 0.15], [1480, 10, 0.15], [1100, 6, 0.2], [840, 0, 0.2]], tilt: -12, q: 22, maxT60: 0.035 }
const PIECE_ON_PIECE_B = { seed: 7402, count: 40, low: 800, high: 5000, peaks: [[1550, 13, 0.15], [1150, 9, 0.18], [850, 2, 0.2]], tilt: -14, q: 22, maxT60: 0.035 }

/** A hard piece set on the wooden board. */
const tock = (at, extra = {}) => ({
  kind: 'tock',
  at,
  cloud: MOVE_A,
  contact: 0.0008,
  thump: 0.15,
  noise: [0.03, 0.0006, 400, 3000],
  ...extra,
})
/** Piece hitting piece. */
const snap = (at, extra = {}) => ({
  kind: 'tock',
  at,
  cloud: PIECE_ON_PIECE,
  contact: 0.00022,
  thump: 0,
  noise: [0.05, 0.0003, 1000, 6000],
  ...extra,
})

/**
 * Loudness targets (short-window LUFS, see dsp.mjs shortLoudness). The plain move is the reference; the
 * others sit relative to it: a capture is a little firmer, game events stand out a little, check warns.
 */
const TARGET = {
  move: -26,
  capture: -22.5,
  castle: -25.5,
  check: -23,
  checkmate: -23,
  promotion: -24.5,
  'game-over': -24.5,
  'puzzle-correct': -24.5,
  'puzzle-wrong': -24.5,
}

/** The accents of the sounds approved in rounds 1 and 2, unchanged. */
const CHECKMATE_ACCENT = [
  bar(0.1, NOTE.E5, { partials: MARIMBA, t60: 0.42, gain: 0.4 }),
  bar(0.26, NOTE.A4, { partials: MARIMBA, t60: 0.5, gain: 0.48 }),
]
const PROMOTION_ACCENT = [
  bar(0.06, NOTE.C6, { partials: BLOCK, t60: 0.1, gain: 0.22, contact: 0.0005 }),
  bar(0.12, NOTE.C6 * 1.5, { partials: BLOCK, t60: 0.1, gain: 0.2, contact: 0.0005 }),
]
const CORRECT_ACCENT = [
  bar(0.06, NOTE.G4, { partials: MARIMBA, t60: 0.24, gain: 0.3 }),
  bar(0.115, NOTE.D5, { partials: MARIMBA, t60: 0.26, gain: 0.3 }),
  bar(0.17, NOTE.G5, { partials: MARIMBA, t60: 0.3, gain: 0.3 }),
]
const DRAW_ACCENT = [
  bar(0.12, NOTE.Eb5, { partials: MARIMBA, t60: 0.4, gain: 0.38 }),
  bar(0.36, NOTE.C5, { partials: MARIMBA, t60: 0.55, gain: 0.36 }),
]

/** `count` variants of one design: same piece, a different touch each time. */
const variants = (count, file, seed, events) =>
  Array.from({ length: count }, (_, i) => ({ file: `${file}-${i + 1}`, seed: seed + i, vary: 1, events: events(i) }))

/** An approved sound kept exactly as approved, next to the same accent on the new move hit. */
const keepOrNewHit = (file, approvedSeed, approvedHit, newHit, accent, round) => [
  { option: 'Approved', note: `Exactly as you approved it (round ${round} move hit).`, file, seed: approvedSeed, events: [approvedHit, ...accent] },
  { option: 'New hit', note: 'Same accent, new wooden move hit (move option A).', file: `${file}-new`, seed: approvedSeed + 10000, events: [newHit, ...accent] },
]

/**
 * The library. `variants` of one effect are all used by the app (one picked at random per play, never the
 * same twice in a row) to avoid listening fatigue. `options` are alternative designs: you pick one; an option
 * with `variants` has several takes of itself. `approved` marks the round a design was approved in.
 */
export const EFFECTS = [
  {
    id: 'move',
    label: 'Move',
    description: 'Approved in round 4 (option A): a deep wooden "tock". Six takes; the app picks one at random.',
    target: TARGET.move,
    highpass: 160,
    approved: 4,
    variants: variants(6, 'move-a', 3101, () => [tock(0)]),
  },
  {
    id: 'capture',
    label: 'Capture',
    description: 'Round 4 option A, more audible: louder overall, with a firmer click and landing (same shape).',
    target: TARGET.capture,
    variants: variants(3, 'capture-a', 3301, (i) => [
      snap(0, { gain: 1.2, contact: 0.00035 }),
      tock(0.033 + i * 0.003, { gain: 1.0 }),
    ]),
  },
  {
    id: 'castle',
    label: 'Castling',
    description: 'Approved in round 4 (option B): king hit, a tiny scratch, rook hit.',
    target: TARGET.castle,
    approved: 4,
    variants: variants(2, 'castle-b', 3601, (i) => [
      tock(0, { pitch: 0.98 }),
      slide(0.03, 0.045, { gain: 0.3, center: 1800 }),
      tock(0.09 + i * 0.006, { gain: 0.85, pitch: 1.03 }),
    ]),
  },
  {
    id: 'check',
    label: 'Check',
    description: 'The approved move sound first, clearly heard, then a threatening sound just after it.',
    target: TARGET.check,
    options: [
      {
        option: 'A',
        note: 'Move, then a dark low "DUM": a drum hit with a clashing low bell chord.',
        file: 'check-a',
        seed: 3801,
        events: [
          tock(0, { gain: 1.1 }),
          bar(0.075, 185, { partials: MEMBRANE, t60: 0.24, gain: 0.55, contact: 0.0009 }),
          bar(0.076, 466.16, { partials: BELL, t60: 0.4, gain: 0.36, contact: 0.0003 }),
          bar(0.077, NOTE.E5, { partials: BELL, t60: 0.35, gain: 0.3, contact: 0.0003 }),
        ],
      },
      {
        option: 'B',
        note: 'Move, then an alarm: two quick strikes of a tense bell chord.',
        file: 'check-b',
        seed: 3802,
        events: [
          tock(0, { gain: 1.1 }),
          bar(0.075, NOTE.D5, { partials: BELL, t60: 0.28, gain: 0.34, contact: 0.00025 }),
          bar(0.076, NOTE.Gs5, { partials: BELL, t60: 0.25, gain: 0.26, contact: 0.00025 }),
          bar(0.19, NOTE.D5, { partials: BELL, t60: 0.38, gain: 0.34, contact: 0.00025 }),
          bar(0.191, NOTE.Gs5, { partials: BELL, t60: 0.33, gain: 0.26, contact: 0.00025 }),
        ],
      },
    ],
  },
  {
    id: 'checkmate',
    label: 'Checkmate',
    description: 'Approved in round 1. Keep it as approved, or with the new wooden move hit at the start.',
    target: TARGET.checkmate,
    approved: 1,
    options: keepOrNewHit('checkmate', 501, felt(0, { gain: 1.0, pitch: 0.95, thump: 1.4 }), tock(0, { gain: 0.55, pitch: 0.95, thump: 1.4 }), CHECKMATE_ACCENT, 1),
  },
  {
    id: 'promotion',
    label: 'Promotion',
    description: 'Approved in round 1. Keep it as approved, or with the new wooden move hit at the start.',
    target: TARGET.promotion,
    approved: 1,
    options: keepOrNewHit('promotion', 601, felt(0), tock(0), PROMOTION_ACCENT, 1),
  },
  {
    id: 'game-over',
    label: 'Game over (draw)',
    description: 'Approved in round 2 (option A). Keep it as approved, or with the new wooden move hit at the start.',
    target: TARGET['game-over'],
    approved: 2,
    options: keepOrNewHit('game-over', 1701, set(0), tock(0), DRAW_ACCENT, 2),
  },
  {
    id: 'puzzle-correct',
    label: 'Puzzle: correct move',
    description: 'Approved in round 1. Keep it as approved, or with the new wooden move hit at the start.',
    target: TARGET['puzzle-correct'],
    approved: 1,
    options: keepOrNewHit('puzzle-correct', 802, felt(0, { gain: 0.9 }), tock(0, { gain: 0.9 }), CORRECT_ACCENT, 1),
  },
  {
    id: 'puzzle-wrong',
    label: 'Puzzle: wrong move',
    description: 'Approved in round 2 (option A): two low wooden notes falling a semitone. No move hit, so nothing to update.',
    target: TARGET['puzzle-wrong'],
    approved: 2,
    variants: [
      {
        file: 'puzzle-wrong',
        seed: 1901,
        events: [
          bar(0, NOTE.D4, { partials: BLOCK, t60: 0.1, gain: 0.5, contact: 0.0009 }),
          bar(0.12, NOTE.Cs4, { partials: BLOCK, t60: 0.13, gain: 0.48, contact: 0.0009 }),
        ],
      },
    ],
  },
]
