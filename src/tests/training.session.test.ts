import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { requireOpeningPositionKey } from '@/openings/position-key'
import { chooseOpponentMove } from '@/training/opponent.strategy'
import { seededRandom } from '@/training/random'
import { TrainingGraph, validateAttempt } from '@/training/repertoire.validator'
import { canTransition, transition } from '@/training/training.state-machine'
import { harness, repertoire } from './helpers/training'

const PIANISSIMO = { kind: 'variation', variationId: 'italian.giuoco-piano.pianissimo' } as const
const FRIED_LIVER = { kind: 'variation', variationId: 'italian.two-knights.fried-liver' } as const

function fenAfter(...san: string[]): string {
  const chess = new Chess()
  for (const move of san) chess.move(move)
  return chess.fen()
}

function keyAfter(...san: string[]): string {
  return requireOpeningPositionKey(fenAfter(...san))
}

describe('training state machine', () => {
  it('allows the documented transitions and rejects the rest', () => {
    expect(canTransition('idle', 'initializing')).toBe(true)
    expect(canTransition('awaiting-move', 'opponent-thinking')).toBe(true)
    expect(canTransition('opponent-thinking', 'opponent-thinking')).toBe(false)
    expect(canTransition('opponent-thinking', 'feedback')).toBe(false)
    expect(canTransition('completed', 'awaiting-move')).toBe(false)
    expect(canTransition('idle', 'awaiting-move')).toBe(false)
    expect(() => transition('completed', 'initializing')).toThrow(/Invalid training transition/)
  })
})

describe('repertoire validation (contextual)', () => {
  const pianissimo = new TrainingGraph(repertoire, ['italian.giuoco-piano.pianissimo'], { trainingSide: 'w', includeTraps: false })
  const gpBefore = fenAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5')
  const gpKey = requireOpeningPositionKey(gpBefore)
  it('accepts the primary move and the accepted alternatives of the selected variation', () => {
    const expected = pianissimo.expectedMoves(gpKey).map((move) => `${move.edge.san}:${move.role}`)
    expect(expected).toEqual(['c3:primary', 'd3:alternative', 'O-O:alternative'])
    const after = (san: string) => {
      const chess = new Chess(gpBefore)
      chess.move(san)
      return chess.fen()
    }
    expect(validateAttempt({ graph: pianissimo, keyBefore: gpKey, uci: 'c2c3', fenAfter: after('c3') }).verdict).toBe('repertoire-primary')
    expect(validateAttempt({ graph: pianissimo, keyBefore: gpKey, uci: 'd2d3', fenAfter: after('d3') }).verdict).toBe('repertoire-alternative')
  })

  it('treats known book moves outside the selection as outside-selection, not as mistakes', () => {
    // 4.b4 is the Evans Gambit: book, but not part of the Pianissimo selection.
    const chess = new Chess(gpBefore)
    chess.move('b4')
    const result = validateAttempt({ graph: pianissimo, keyBefore: gpKey, uci: 'b2b4', fenAfter: chess.fen() })
    expect(result.verdict).toBe('book-outside-selection')
    expect(result.outsideVariationIds).toContain('italian.giuoco-piano.evans')
  })

  it('marks a legal move outside the whole repertoire as outside-repertoire (no chess verdict)', () => {
    const chess = new Chess(gpBefore)
    chess.move('a3')
    expect(validateAttempt({ graph: pianissimo, keyBefore: gpKey, uci: 'a2a3', fenAfter: chess.fen() }).verdict).toBe('outside-repertoire')
    // With a named-position lookup, it becomes a book move outside the selection.
    expect(
      validateAttempt({ graph: pianissimo, keyBefore: gpKey, uci: 'a2a3', fenAfter: chess.fen(), isBookPosition: () => true }).verdict,
    ).toBe('book-outside-selection')
  })

  it('recognizes a repertoire mistake of the trainee side', () => {
    const before = fenAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O')
    const chess = new Chess(before)
    chess.move('Ng5')
    const result = validateAttempt({ graph: pianissimo, keyBefore: requireOpeningPositionKey(before), uci: 'f3g5', fenAfter: chess.fen() })
    expect(result.verdict).toBe('known-mistake')
  })

  it('accepts a move order that transposes into a supported position of the scope', () => {
    // 4.O-O Nf6 5.d3 d6: the main line continues with 6.c3; 6.Re1 is not prepared, but 5.c3 / 6.c3 transposes.
    const before = fenAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6', 'd3', 'd6')
    const chess = new Chess(before)
    chess.move('c3')
    const result = validateAttempt({ graph: pianissimo, keyBefore: requireOpeningPositionKey(before), uci: 'c2c3', fenAfter: chess.fen() })
    expect(['repertoire-primary', 'repertoire-alternative', 'transposition']).toContain(result.verdict)
  })

  it('a known opening move is not automatically correct for every selection', () => {
    // 4.d3 against the Two Knights is book, but outside the aggressive Fried Liver selection.
    const friedLiver = new TrainingGraph(repertoire, ['italian.two-knights.fried-liver'], { trainingSide: 'w', includeTraps: false })
    const before = fenAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6')
    const chess = new Chess(before)
    chess.move('d3')
    const result = validateAttempt({ graph: friedLiver, keyBefore: requireOpeningPositionKey(before), uci: 'd2d3', fenAfter: chess.fen() })
    expect(result.verdict).toBe('book-outside-selection')
    expect(friedLiver.expectedMoves(requireOpeningPositionKey(before)).map((move) => move.edge.san)).toEqual(['Ng5'])
  })

  it('narrows to the teaching line move when one is given (others become alternatives)', () => {
    const chess = new Chess(gpBefore)
    chess.move('c3')
    const result = validateAttempt({ graph: pianissimo, keyBefore: gpKey, uci: 'c2c3', fenAfter: chess.fen(), expectedUci: ['d2d3'] })
    expect(result.verdict).toBe('repertoire-alternative')
  })
})

describe('opponent strategies', () => {
  const all = new TrainingGraph(repertoire, repertoire.getRootVariations().map((v) => v.id), { trainingSide: 'w', includeTraps: false })
  const key = keyAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4')
  const candidates = all.opponentCandidates(key)
  const base = {
    random: seededRandom(1),
    targetLine: null,
    ply: 5,
    terminalsAfter: (candidate: (typeof candidates)[number]) => all.reachableTerminals(candidate.edge.to),
    completedTerminals: new Set<string>(),
    mistakesByKey: new Map<string, number>(),
  }

  it('offers only prepared replies of the scope', () => {
    const sans = candidates.map((candidate) => candidate.edge.san).sort()
    expect(sans).toEqual(['Bc5', 'Be7', 'Nd4', 'Nf6', 'd6', 'f5', 'h6'].sort())
  })

  it('fixed follows the teaching line, otherwise the principal reply', () => {
    const line = repertoire.getLine('fl.main')!
    expect(chooseOpponentMove(candidates, { ...base, strategy: 'fixed', targetLine: line })?.edge.san).toBe('Nf6')
    const fixed = chooseOpponentMove(candidates, { ...base, strategy: 'fixed' })
    expect(fixed?.lineKinds).toContain('principal')
  })

  it('random is reproducible with a seed and varies across seeds', () => {
    const pick = (seed: number) => chooseOpponentMove(candidates, { ...base, strategy: 'random', random: seededRandom(seed) })?.edge.san
    expect(pick(42)).toBe(pick(42))
    const seen = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(pick))
    expect(seen.size).toBeGreaterThan(2)
  })

  it('random prefers branches whose endpoints were not completed yet', () => {
    const target = candidates.find((candidate) => candidate.edge.san === 'Bc5')!
    const completed = new Set<string>()
    for (const candidate of candidates) {
      if (candidate !== target) for (const terminal of all.reachableTerminals(candidate.edge.to)) completed.add(terminal)
    }
    for (let seed = 1; seed < 20; seed += 1) {
      const choice = chooseOpponentMove(candidates, { ...base, strategy: 'random', random: seededRandom(seed), completedTerminals: completed })
      expect(choice?.edge.san).toBe('Bc5')
    }
  })

  it('weakness prefers branches with session mistakes', () => {
    const weakKey = keyAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6')
    const choice = chooseOpponentMove(candidates, {
      ...base,
      strategy: 'weakness',
      mistakesByKey: new Map([[weakKey, 2]]),
      positionsAfter: (candidate) => [candidate.edge.to],
    })
    expect(choice?.edge.san).toBe('Nf6')
  })

  it('returns null when nothing is prepared', () => {
    expect(chooseOpponentMove([], { ...base, strategy: 'random' })).toBeNull()
  })
})

describe('TrainingSession', () => {
  it('starts awaiting the first trainee move and the opponent replies after the delay', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed', length: { kind: 'rounds', count: 1 } })
    h.session.start()
    expect(h.session.getState().phase).toBe('awaiting-move')
    expect(h.session.getState().decision?.recommended.san).toBe('e4')
    expect(h.play('e4')).toBe(true)
    expect(h.session.getState().phase).toBe('opponent-thinking')
    expect(h.timers.pending.size).toBe(1)
    expect([...h.timers.pending.values()][0]?.ms).toBe(700)
    h.reply()
    expect(h.sans()).toEqual(['e4', 'e5'])
    expect(h.session.getState().phase).toBe('awaiting-move')
  })

  it('rejects user moves during the opponent turn and duplicate moves', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed' })
    h.session.start()
    h.play('e4')
    // Black to move: a second White attempt is impossible, and a Black move is not the trainee's.
    expect(h.session.attemptMove({ from: 'e7', to: 'e5' })).toBe(false)
    expect(h.session.getState().attempts).toHaveLength(1)
    h.reply()
    expect(h.timers.pending.size).toBe(0)
    expect(h.sans()).toEqual(['e4', 'e5'])
  })

  it('keeps the training position after a wrong attempt and records it without touching the timeline', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed' })
    h.session.start()
    expect(h.play('d4')).toBe(false)
    const state = h.session.getState()
    expect(h.sans()).toEqual([])
    expect(state.phase).toBe('feedback')
    expect(state.rejected?.san).toBe('d4')
    expect(state.attempts[0]).toMatchObject({ san: 'd4', accepted: false, committed: false })
    expect(state.attemptClassifications[state.attempts[0]!.attemptId]?.committed).toBe(false)
    expect(h.play('e4')).toBe(true)
    expect(h.session.getState().positions[0]?.outcome).toBe('after-retry')
  })

  it('ignores illegal moves completely (no attempt record)', () => {
    const h = harness({ scope: PIANISSIMO })
    h.session.start()
    expect(h.session.attemptMove({ from: 'e2', to: 'e5' })).toBe(false)
    expect(h.session.getState().attempts).toHaveLength(0)
    expect(h.session.getState().phase).toBe('awaiting-move')
  })

  it('accepts an alternative in practice and continues through the transposition', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed' })
    h.session.start()
    for (const san of ['e4', 'Nf3', 'Bc4']) {
      h.play(san)
      h.reply()
    }
    expect(h.play('d3')).toBe(true)
    expect(h.session.getState().feedback?.kind).toBe('alternative')
    h.reply()
    expect(h.sans().slice(-2)).toEqual(['d3', 'Nf6'])
    expect(h.session.getState().decision?.recommended.san).toBe('c3')
  })

  it('reaches an explicit endpoint and completes after the configured rounds', () => {
    const h = harness({ scope: FRIED_LIVER, strategy: 'fixed', length: { kind: 'rounds', count: 1 } })
    h.session.start()
    let guard = 0
    while (h.session.getState().phase !== 'completed' && guard++ < 100) {
      const state = h.session.getState()
      if (state.decision !== null) h.play(state.decision.recommended.san)
      else h.reply()
    }
    const state = h.session.getState()
    expect(state.completion).toBe('length-reached')
    expect(state.rounds).toHaveLength(1)
    expect(state.rounds[0]?.end).toBe('endpoint')
    expect(state.rounds[0]?.endpointLineIds).toContain('fl.main')
    expect(h.sans().join(' ')).toBe('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4 O-O c6 d4')
  })

  it('covers different opponent branches across rounds in mixed practice', () => {
    const h = harness({ scope: { kind: 'all' }, strategy: 'random', length: { kind: 'all-lines' }, seed: 3 })
    h.session.start()
    let guard = 0
    while (h.session.getState().phase !== 'completed' && guard++ < 3000) {
      const state = h.session.getState()
      if (state.phase === 'round-complete') h.session.nextRound()
      else if (state.decision !== null) h.play(state.decision.recommended.san)
      else h.reply()
    }
    const state = h.session.getState()
    expect(state.completion).toBe('all-lines')
    const ends = new Set(state.rounds.map((round) => round.endKey))
    expect(ends.size).toBe(state.rounds.length)
    expect(state.rounds.every((round) => round.end === 'endpoint')).toBe(true)
  })

  it('does not count a missing continuation as a completed endpoint', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed' })
    h.session.start()
    // Force the round to end through an incomplete branch: end the session instead.
    h.session.end()
    const state = h.session.getState()
    expect(state.phase).toBe('completed')
    expect(state.completion).toBe('user-ended')
    expect(state.rounds[0]?.end).toBe('abandoned')
  })

  it('restart / dispose cancels a pending opponent move', () => {
    const h = harness({ scope: PIANISSIMO })
    h.session.start()
    h.play('e4')
    expect(h.timers.pending.size).toBe(1)
    h.session.dispose()
    expect(h.timers.pending.size).toBe(0)
    h.reply()
    expect(h.sans()).toEqual(['e4'])
    expect(h.session.attemptMove({ from: 'g1', to: 'f3' })).toBe(false)
  })

  it('pause cancels the pending reply and resume schedules it again', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed' })
    h.session.start()
    h.play('e4')
    h.session.pause()
    expect(h.session.getState().phase).toBe('paused')
    expect(h.timers.pending.size).toBe(0)
    h.session.resume()
    expect(h.session.getState().phase).toBe('opponent-thinking')
    h.reply()
    expect(h.sans()).toEqual(['e4', 'e5'])
  })
})

describe('hints', () => {
  it('progress through four levels, mark the position as hinted / revealed and set no answer before', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed' })
    h.session.start()
    for (const san of ['e4', 'Nf3', 'Bc4', 'c3', 'd3', 'O-O']) {
      h.play(san)
      h.reply()
    }
    expect(h.session.getState().hint).toBeNull()
    h.session.requestHint()
    let hint = h.session.getState().hint!
    expect(hint.level).toBe(1)
    expect(hint.content[0]?.level).toBe(1)
    h.session.requestHint()
    hint = h.session.getState().hint!
    expect(hint.content[1]).toMatchObject({ level: 2, piece: 'r' })
    h.session.requestHint()
    expect(h.session.getState().hint!.content[2]).toMatchObject({ level: 3, from: 'f1', to: 'e1' })
    h.session.requestHint()
    expect(h.session.getState().hint!.content[3]).toMatchObject({ level: 4, san: 'Re1' })
    expect(h.session.getState().feedback?.kind).toBe('revealed')
    expect(h.play('Re1')).toBe(true)
    const visit = h.session.getState().positions.at(-1)!
    expect(visit.outcome).toBe('revealed')
    expect(visit.hintsUsed).toBe(4)
    expect(h.session.getState().hint).toBeNull()
  })

  it('a hinted answer is not an independent first-attempt success', () => {
    const h = harness({ scope: PIANISSIMO, strategy: 'fixed' })
    h.session.start()
    h.session.requestHint()
    h.play('e4')
    expect(h.session.getState().positions[0]?.outcome).toBe('hinted')
    expect(h.session.getState().attempts[0]?.hintLevel).toBe(1)
  })

  it('drill mode has no hints but allows revealing the answer', () => {
    const h = harness({ scope: PIANISSIMO, mode: 'drill', hintsEnabled: false })
    h.session.start()
    h.session.requestHint()
    expect(h.session.getState().hint).toBeNull()
    h.session.reveal()
    expect(h.session.getState().hint?.level).toBe(4)
    expect(h.session.getState().positions[0]?.revealed).toBe(true)
  })
})

describe('Learn mode', () => {
  it('follows the teaching line, explains alternatives without switching silently, and demonstrates', () => {
    const h = harness({ mode: 'learn', scope: PIANISSIMO, strategy: 'fixed', hintsEnabled: true, lineId: 'pian.main' })
    h.session.start()
    expect(h.session.getState().lesson).toEqual({ step: 0, total: 13 })
    for (const san of ['e4', 'Nf3', 'Bc4']) {
      h.play(san)
      h.reply()
    }
    const decision = h.session.getState().decision!
    expect(decision.recommended.san).toBe('c3')
    expect(decision.recommended.note?.text).toMatch(/c3 has two jobs/)
    expect(decision.accepted.map((move) => move.san)).toEqual(['c3', 'd3', 'O-O'])
    // An accepted alternative is explained, not played, until the user chooses to follow it.
    expect(h.play('d3')).toBe(false)
    expect(h.session.getState().feedback).toMatchObject({ kind: 'alternative', committed: false, mainSan: 'c3' })
    expect(h.sans()).toHaveLength(6)
    h.session.dismissFeedback()
    h.session.demonstrate()
    expect(h.sans().at(-1)).toBe('c3')
    expect(h.session.getState().feedback?.kind).toBe('demonstrated')
    h.reply()
    expect(h.sans().at(-1)).toBe('Nf6')
    expect(h.session.getState().lesson?.step).toBe(4)
  })

  it('following an alternative switches to the line that contains it', () => {
    const h = harness({ mode: 'learn', scope: PIANISSIMO, strategy: 'fixed', lineId: 'pian.main' })
    h.session.start()
    for (const san of ['e4', 'Nf3', 'Bc4']) {
      h.play(san)
      h.reply()
    }
    h.play('d3')
    h.session.followAlternative()
    expect(h.session.getState().targetLine?.id).toBe('pian.order-d3')
    h.reply()
    expect(h.sans().slice(-2)).toEqual(['d3', 'Nf6'])
  })

  it('repeat goes back to the previous decision without leaving stale timers', () => {
    const h = harness({ mode: 'learn', scope: PIANISSIMO, strategy: 'fixed', lineId: 'pian.main' })
    h.session.start()
    h.play('e4')
    expect(h.timers.pending.size).toBe(1)
    h.session.repeatDecision()
    expect(h.timers.pending.size).toBe(0)
    expect(h.sans()).toEqual([])
    expect(h.session.getState().decision?.recommended.san).toBe('e4')
  })

  it('completes at the end of the line', () => {
    const h = harness({ mode: 'learn', scope: FRIED_LIVER, strategy: 'fixed' })
    h.session.start()
    let guard = 0
    while (h.session.getState().phase !== 'completed' && guard++ < 100) {
      const state = h.session.getState()
      if (state.decision !== null) h.session.demonstrate()
      else h.reply()
    }
    expect(h.session.getState().completion).toBe('lesson-end')
    expect(h.session.getState().lesson).toMatchObject({ step: 10, total: 10 })
  })
})

describe('session start options', () => {
  it('starts from a variation start position with context moves auto-played', () => {
    const h = harness({ scope: FRIED_LIVER, startFrom: 'variation-start', strategy: 'fixed' })
    h.session.start()
    // The Fried Liver starts after 6.Nxf7 (Black to move): the opponent replies first.
    expect(h.sans().join(' ')).toBe('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7')
    expect(h.session.getState().prefixPlies).toBe(11)
    expect(h.session.getState().phase).toBe('opponent-thinking')
    h.reply()
    const state = h.session.getState()
    expect(h.sans().at(-1)).toBe('Kxf7')
    expect(state.decision?.recommended.san).toBe('Qf3+')
    expect(state.moves.every((move) => move?.repertoire === 'repertoire-primary' || move?.repertoire === 'opponent-book')).toBe(true)
  })

  it('review mode rebuilds each stored position from its start FEN and history', () => {
    const h = harness({
      mode: 'review',
      reviewItems: [
        {
          startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          history: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'],
          variationIds: ['italian.giuoco-piano.pianissimo'],
          expectedSan: ['c3'],
        },
      ],
    })
    h.session.start()
    expect(h.session.getState().decision?.recommended.san).toBe('c3')
    expect(h.play('a3')).toBe(false)
    expect(h.play('d3')).toBe(true)
    expect(h.session.getState().completion).toBe('review-done')
    expect(h.session.getState().rounds[0]?.end).toBe('review-solved')
  })
})
