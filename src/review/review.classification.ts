/**
 * Review move classification on Expected Points (EP), following the bands Chess.com publishes
 * (support.chess.com article 8572705, read 2026-12-07):
 *
 *   Best 0.00 · Excellent 0.00–0.02 · Good 0.02–0.05 · Inaccuracy 0.05–0.10 ·
 *   Mistake 0.10–0.20 · Blunder 0.20–1.00         (expected points lost by the move)
 *
 * EP comes from win-probability.ts: the Lichess win-percent curve, a published, fitted model.
 * Chess.com's own EP model is rating-dependent and unpublished, so the categories follow
 * Chess.com's thresholds on a documented approximation of its EP, not its exact numbers.
 * Losses near the end of a decided game are naturally small on this curve (+8 → +5 costs
 * 0.02 EP), so no separate "decided position" cap is needed.
 *
 * Special categories are deliberately conservative: they need positive evidence, and when the
 * evidence is missing the move simply keeps its EP category.
 *
 * Brilliant (Chess.com: "a good piece sacrifice"; best or nearly best; the mover is not left in
 * a bad position and was not already completely winning). All must hold:
 *   - material invested >= 200 cp after every capture sequence settles (sacrifice.ts), i.e. at
 *     least a minor piece for a pawn;
 *   - EP loss <= 0.02 (best or excellent), measured at the verification depth;
 *   - mover's EP after the move >= 0.45 (not a bad position) and EP before <= 0.90 (not already
 *     completely winning);
 *   - not a book move, not the only legal move, and not a king move (a king cannot be sacrificed).
 *   (Benchmark finding: a king walk that left material en prise passed the material test.)
 *
 * Great (Chess.com: critical to the outcome; losing → equal, equal → winning, or the only good
 * move). All must hold:
 *   - the played move is the engine's best move;
 *   - the second-best move (MultiPV 2, verification depth) loses >= 0.15 EP: every alternative
 *     is at least a clear mistake, so the move is the only good one;
 *   - the outcome is at stake: the second-best move leaves the mover <= 0.80 EP (the
 *     alternatives would not still be winning) and the best move keeps >= 0.30 EP;
 *   - not book, not forced, not an obvious recapture of a piece just taken, and the mover is not in
 *     check (escaping a check is a necessity, not a hard-to-find idea; benchmark finding: king
 *     escapes in a chaotic game were being called Great).
 *
 * Miss (Chess.com: failing to capitalize on the opponent's mistake). Either:
 *   - the opponent's previous move lost >= 0.10 EP, this move loses >= 0.10 EP, and it gives
 *     the gift back without making things worse than before the opponent's mistake
 *     (EP after >= EP before the opponent's move − 0.05); or
 *   - a forced mate was available, the move does not keep a forced mate, it loses >= 0.05 EP,
 *     and the mover is still better afterwards (EP after >= 0.50).
 *   Otherwise a big loss stays a Mistake or Blunder.
 *
 * Book: the position after the move is in the verified opening dataset and the move loses
 * < 0.10 EP (a theory move that is a mistake by the engine is still shown as a mistake).
 *
 * Priority: unclassified > book > brilliant > great > miss > EP band.
 */
import { Chess } from 'chess.js'
import type { Color, MoveRecord } from '@/chess'
import type { WhiteScore } from '@/engine/engine.types'
import { materialInvested } from './sacrifice'
import type { MoveCategory } from './review.types'
import { expectedPointsFor } from './win-probability'

export const EP_BANDS = {
  /** loss < excellent → Excellent (loss 0 or the engine's move → Best) */
  excellent: 0.02,
  good: 0.05,
  inaccuracy: 0.1,
  mistake: 0.2,
} as const

export const REVIEW_RULES = {
  brilliantMinInvested: 200,
  brilliantMaxLoss: 0.02,
  brilliantMinAfter: 0.45,
  brilliantMaxBefore: 0.9,
  greatMinGap: 0.15,
  greatMinAfter: 0.3,
  greatMaxSecond: 0.8,
  missMinOpponentLoss: 0.1,
  missMinLoss: 0.1,
  missTolerance: 0.05,
  missedMateMinLoss: 0.05,
  missedMateMinAfter: 0.5,
  bookMaxLoss: 0.1,
} as const

export interface ReviewMoveFacts {
  readonly mover: Color
  readonly uci: string
  readonly fenBefore: string
  readonly legalMoveCount: number
  readonly bookAfter: boolean
  /** Evaluation of the position before the move (best play), White view. */
  readonly best: WhiteScore | null
  readonly bestUci: string | null
  /** Evaluation of the position after the move, White view. */
  readonly played: WhiteScore | null
  /** Score of the engine's second-best move in the position before (MultiPV 2), if measured. */
  readonly second: WhiteScore | null
  /** EP lost by the opponent's previous move (null = unknown / first move). */
  readonly previousOpponentLoss: number | null
  /** Evaluation before the opponent's previous move (White view), for Miss. */
  readonly beforeOpponentMove: WhiteScore | null
  /** The move captures on the square where the opponent just captured. */
  readonly isRecapture: boolean
}

export interface ReviewClassification {
  readonly category: MoveCategory
  readonly reason: string
  /** Expected points lost (0–1), null when unclassified. */
  readonly epLoss: number | null
}

export function bandOf(loss: number): Exclude<MoveCategory, 'brilliant' | 'great' | 'book' | 'miss' | 'unclassified' | 'best'> {
  if (loss < EP_BANDS.excellent) return 'excellent'
  if (loss < EP_BANDS.good) return 'good'
  if (loss < EP_BANDS.inaccuracy) return 'inaccuracy'
  if (loss < EP_BANDS.mistake) return 'mistake'
  return 'blunder'
}

const isMateFor = (score: WhiteScore, color: Color): boolean => score.kind === 'mate' && score.winner === color

export function classifyReviewMove(facts: ReviewMoveFacts): ReviewClassification {
  const { best, played, mover } = facts
  if (best === null || played === null) {
    return { category: 'unclassified', reason: 'There was not enough engine evidence to classify this move.', epLoss: null }
  }
  const epBefore = expectedPointsFor(best, mover)
  const epAfter = expectedPointsFor(played, mover)
  const loss = Math.max(0, epBefore - epAfter)
  const isTop = facts.bestUci !== null && facts.bestUci === facts.uci
  const forced = facts.legalMoveCount <= 1

  if (facts.bookAfter && loss < REVIEW_RULES.bookMaxLoss) {
    return { category: 'book', reason: 'The resulting position is a named position of the opening dataset.', epLoss: loss }
  }

  const position = inspect(facts.fenBefore, facts.uci)
  if (
    !forced &&
    !facts.bookAfter &&
    !position.kingMove &&
    loss <= REVIEW_RULES.brilliantMaxLoss &&
    epAfter >= REVIEW_RULES.brilliantMinAfter &&
    epBefore <= REVIEW_RULES.brilliantMaxBefore
  ) {
    const invested = materialInvested(facts.fenBefore, facts.uci)
    if (invested >= REVIEW_RULES.brilliantMinInvested) {
      return {
        category: 'brilliant',
        reason: `A sound sacrifice: gives up about ${(invested / 100).toFixed(1)} pawns of material and is ${isTop ? 'the engine’s first choice' : 'as good as the engine’s first choice'}.`,
        epLoss: loss,
      }
    }
  }

  if (isTop && !forced && !facts.bookAfter && !facts.isRecapture && !position.inCheck && facts.second !== null) {
    const epSecond = expectedPointsFor(facts.second, mover)
    const gap = epBefore - epSecond
    if (gap >= REVIEW_RULES.greatMinGap && epSecond <= REVIEW_RULES.greatMaxSecond && epAfter >= REVIEW_RULES.greatMinAfter) {
      return {
        category: 'great',
        reason: `The only good move: the next best move loses ${percent(gap)} of the expected result.`,
        epLoss: loss,
      }
    }
  }

  if (isMateFor(best, mover) && !isMateFor(played, mover) && loss >= REVIEW_RULES.missedMateMinLoss && epAfter >= REVIEW_RULES.missedMateMinAfter) {
    return { category: 'miss', reason: 'A forced mate was available and was not played.', epLoss: loss }
  }
  if (
    facts.previousOpponentLoss !== null &&
    facts.previousOpponentLoss >= REVIEW_RULES.missMinOpponentLoss &&
    loss >= REVIEW_RULES.missMinLoss &&
    facts.beforeOpponentMove !== null &&
    epAfter >= expectedPointsFor(facts.beforeOpponentMove, mover) - REVIEW_RULES.missTolerance
  ) {
    return { category: 'miss', reason: `Did not make use of the opponent’s mistake: gives back ${percent(loss)} of the expected result.`, epLoss: loss }
  }

  if (isTop || (loss === 0 && !mateSaturated(best, played))) {
    return { category: 'best', reason: isTop ? 'This is the engine’s first choice.' : 'As good as the engine’s first choice.', epLoss: 0 }
  }
  const band = bandOf(loss)
  return { category: band, reason: lossReason(band, loss), epLoss: loss }
}

/** Both scores are forced mates for the same side: EP is 1 or 0 for both, but they differ. */
function mateSaturated(best: WhiteScore, played: WhiteScore): boolean {
  return best.kind === 'mate' && played.kind === 'mate' && best.winner === played.winner
}

function percent(loss: number): string {
  return `${Math.round(loss * 100)}%`
}

function lossReason(band: MoveCategory, loss: number): string {
  const verb =
    band === 'excellent'
      ? 'is almost as good as the best move'
      : band === 'good'
        ? 'is a good move'
        : band === 'inaccuracy'
          ? 'is an inaccuracy'
          : band === 'mistake'
            ? 'is a mistake'
            : 'is a blunder'
  return `This move ${verb}: it loses ${percent(loss)} of the expected result compared with the best move.`
}

function inspect(fen: string, uci: string): { inCheck: boolean; kingMove: boolean } {
  try {
    const chess = new Chess(fen)
    return { inCheck: chess.inCheck(), kingMove: chess.get(uci.slice(0, 2) as never)?.type === 'k' }
  } catch {
    return { inCheck: false, kingMove: false }
  }
}

/** The move captures on the square where the opponent's previous move captured. */
export function isRecaptureOf(previous: MoveRecord | undefined, current: MoveRecord): boolean {
  return previous !== undefined && previous.captured !== undefined && current.captured !== undefined && previous.to === current.to
}
