/**
 * Review move classification: refines the Phase 5 engine verdict into the ten review categories.
 *
 * Original, documented project heuristics. They do NOT reproduce Chess.com's classification and
 * their thresholds are not Chess.com's.
 *
 * Three independent dimensions stay separate in the data: opening theory (Book), engine quality
 * (Phase 5 thresholds, see move-classification.service.ts) and repertoire correctness (training
 * only, never used here).
 *
 * PRIORITY (a move gets exactly one primary category; the first matching rule wins):
 *   1. unclassified  the engine verdict is not "classified" (insufficient depth, error ...)
 *   2. blunder       engine quality is blunder (never hidden by Book, Miss, Great or Brilliant)
 *   3. brilliant     see below
 *   4. great         see below
 *   5. book          the position after the move is a named position of the verified opening
 *                    dataset (lichess chess-openings) and the engine did not flag the move
 *                    as mistake or inaccuracy
 *   6. miss          see below (replaces inaccuracy / mistake; also a missed forced mate)
 *   7. mistake, inaccuracy, best, excellent, good   engine quality
 *
 * Brilliant (all must hold): played = engine's top line; material invested >= 200 cp after all
 * captures settle (a real sacrifice); mover's position is not already decisively winning before
 * the move (best <= +300 cp, no forced mate); the position stays sound (played >= -50 cp or the
 * mover has a forced mate); the second-best line is at least 100 cp worse (the sacrifice is the
 * only way to keep the evaluation); the move is not forced. Searches are MultiPV 3.
 *
 * Great (all must hold): played = engine's top line; the second-best line is at least 150 cp
 * worse (an "only move"); the move keeps the mover from losing (best >= -100 cp, or turns a
 * worse position); it is not Brilliant, not forced and not a mate pattern.
 *
 * Miss (the opponent just erred and the mover did not make use of it): engine quality is
 * inaccuracy or mistake, the opponent's previous move lost >= 100 cp (or allowed a mate), and
 * the mover's best line was worth >= +100 cp; or a forced mate was available and not played
 * while the position stays at least equal (mate-missed with quality below blunder).
 *
 * Limitations: Brilliant and Great are conservative and only look at MultiPV 3 lines at the
 * review depth; they will miss some moves a human would call brilliant. The thresholds are
 * heuristics, not a model of human difficulty.
 */
import type { EngineClassification, MoverScore } from '@/training/move-classification.types'
import { materialInvested } from './sacrifice'
import type { MoveCategory } from './review.types'

export const REVIEW_THRESHOLDS = {
  brilliantMinInvested: 200,
  brilliantMaxBest: 300,
  brilliantMinPlayed: -50,
  brilliantMinGap: 100,
  greatMinGap: 150,
  greatMinBest: -100,
  missMinOpponentLoss: 100,
  missMinAdvantage: 100,
} as const

export interface ReviewClassificationInput {
  readonly engine: EngineClassification
  readonly fenBefore: string
  readonly uci: string
  readonly legalMoveCount: number
  /** The position after the move is in the verified opening dataset. */
  readonly bookAfter: boolean
  /** Centipawn loss of the opponent's previous move (null when unknown); mate-allowed counts as large. */
  readonly previousOpponentLoss: number | null
}

export interface ReviewClassification {
  readonly category: MoveCategory
  readonly reason: string
}

const cp = (score: MoverScore): number | null => (score.kind === 'cp' ? score.cp : null)

export function classifyReviewMove(input: ReviewClassificationInput): ReviewClassification {
  const { engine } = input
  const evidence = engine.evidence
  if (engine.status !== 'classified' || engine.quality === null || evidence === null) {
    return { category: 'unclassified', reason: 'There was not enough engine evidence to classify this move.' }
  }
  const quality = engine.quality
  const forced = input.legalMoveCount <= 1
  const best = evidence.baseline
  const played = evidence.played
  const isTop = evidence.bestMoveUci === input.uci
  const loss = evidence.cpLoss

  if (quality === 'blunder') return { category: 'blunder', reason: lossReason('is a blunder', loss, evidence.mateTransition) }

  const second = evidence.candidates?.[1]
  const gap = second === undefined || best.kind !== 'cp' || second.score.kind !== 'cp' ? null : best.cp - second.score.cp
  const bestCp = cp(best)
  const playedCp = cp(played)

  if (isTop && !forced && quality === 'best' && gap !== null && bestCp !== null) {
    const invested = materialInvested(input.fenBefore, input.uci)
    if (
      invested >= REVIEW_THRESHOLDS.brilliantMinInvested &&
      bestCp <= REVIEW_THRESHOLDS.brilliantMaxBest &&
      (playedCp === null || playedCp >= REVIEW_THRESHOLDS.brilliantMinPlayed) &&
      gap >= REVIEW_THRESHOLDS.brilliantMinGap
    ) {
      return {
        category: 'brilliant',
        reason: `Gives up about ${(invested / 100).toFixed(1)} pawns of material, is the engine's first choice, and the next best move is ${(gap / 100).toFixed(2)} pawns worse.`,
      }
    }
    if (gap >= REVIEW_THRESHOLDS.greatMinGap && bestCp >= REVIEW_THRESHOLDS.greatMinBest) {
      return {
        category: 'great',
        reason: `The only move that keeps the evaluation: the next best move is ${(gap / 100).toFixed(2)} pawns worse.`,
      }
    }
  }

  if (input.bookAfter && quality !== 'mistake' && quality !== 'inaccuracy') {
    return { category: 'book', reason: 'The resulting position is a named position of the opening dataset.' }
  }

  const missedMate = evidence.mateTransition === 'mate-missed' && playedCp !== null && playedCp >= 0
  const opponentErred = input.previousOpponentLoss !== null && input.previousOpponentLoss >= REVIEW_THRESHOLDS.missMinOpponentLoss
  const hadAdvantage = bestCp !== null && bestCp >= REVIEW_THRESHOLDS.missMinAdvantage
  if (missedMate) return { category: 'miss', reason: 'A forced mate was available and was not played.' }
  if ((quality === 'inaccuracy' || quality === 'mistake') && opponentErred && hadAdvantage) {
    return { category: 'miss', reason: lossReason('did not make use of the opponent’s previous mistake', loss, evidence.mateTransition) }
  }

  switch (quality) {
    case 'mistake':
      return { category: 'mistake', reason: lossReason('is a mistake', loss, evidence.mateTransition) }
    case 'inaccuracy':
      return { category: 'inaccuracy', reason: lossReason('is an inaccuracy', loss, evidence.mateTransition) }
    case 'best':
      return { category: 'best', reason: 'This is the engine’s first choice.' }
    case 'excellent':
      return { category: 'excellent', reason: lossReason('is almost as good as the best move', loss, evidence.mateTransition) }
    case 'good':
      return { category: 'good', reason: lossReason('is a good move', loss, evidence.mateTransition) }
    default:
      return { category: 'unclassified', reason: 'This engine category is not used in reviews.' }
  }
}

function lossReason(verb: string, loss: number | null, mate: string): string {
  if (mate === 'mate-missed') return `This move ${verb}: it gave up a forced mate.`
  if (mate === 'mate-allowed' || mate === 'mate-reversed') return `This move ${verb}: it allows a forced mate.`
  return loss === null ? `This move ${verb}.` : `This move ${verb}: it loses about ${(loss / 100).toFixed(2)} pawns compared with the best move.`
}
