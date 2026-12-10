/** Builders of stored session results on the real Italian Game data (progress tests). */
import type { SessionResult, StoredPosition } from '@/training/session-summary.service'
import type { PositionOutcome } from '@/training/training.types'
import { repertoire } from './training'

export const NOW = new Date(2026, 11, 10, 12, 0, 0).getTime()
export const PIANISSIMO = 'italian.giuoco-piano.pianissimo'
export const line = repertoire.getPrincipalLine(PIANISSIMO)!
export const whitePlies = line.plies.filter((ply) => ply.color === 'w' && ply.role !== 'mistake')

export function position(index: number, outcome: PositionOutcome, wrong = 0): StoredPosition {
  const ply = whitePlies[index]!
  const history = line.plies.slice(0, ply.ply - 1).map((item) => item.uci)
  return {
    startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    history,
    key: ply.fromKey,
    expectedSan: [ply.san],
    variationIds: [PIANISSIMO],
    outcome,
    hintLevel: outcome === 'hinted' ? 1 : outcome === 'revealed' ? 4 : 0,
    revealed: outcome === 'revealed',
    attempts: [
      ...Array.from({ length: wrong }, () => ({ san: 'a3', uci: 'a2a3', verdict: 'outside-repertoire', accepted: false, engineQuality: null })),
      ...(outcome === 'revealed' ? [] : [{ san: ply.san, uci: ply.uci, verdict: 'repertoire-primary', accepted: true, engineQuality: null }]),
    ],
  }
}

export function result(id: string, endedAt: number, positions: StoredPosition[], extra: Partial<SessionResult> = {}): SessionResult {
  const firstTry = positions.filter((item) => item.outcome === 'first-try').length
  return {
    version: 1,
    id,
    openingId: 'italian-game',
    mode: 'guided',
    scope: { kind: 'variation', variationId: PIANISSIMO },
    strategy: 'fixed',
    startedAt: endedAt - 60_000,
    endedAt,
    completion: 'length-reached',
    stats: {
      positions: positions.length,
      attempts: positions.length,
      firstAttemptCorrect: firstTry,
      correctPositions: firstTry,
      incorrectPositions: positions.length - firstTry,
      incorrectAttempts: positions.reduce((sum, item) => sum + item.attempts.filter((a) => !a.accepted).length, 0),
      acceptedAlternatives: 0,
      outsideRepertoire: 0,
      knownMistakes: 0,
      hintsUsed: 0,
      hintedPositions: positions.filter((item) => item.outcome === 'hinted').length,
      revealed: positions.filter((item) => item.revealed).length,
      bookMoves: 0,
      engineClassified: 0,
      engineQuality: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, great: 0, brilliant: 0, 'missed-win': 0 },
      enginePending: 0,
      recallAccuracy: positions.length === 0 ? null : firstTry / positions.length,
      roundsCompleted: 1,
      roundsIncomplete: 0,
      targetRounds: 1,
      completion: 1,
      durationMs: 60_000,
      completedVariationIds: [PIANISSIMO],
    },
    positions,
    finalPgn: '',
    ...extra,
  }
}

