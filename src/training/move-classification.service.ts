/**
 * Engine move quality classification (pure functions) and the badge presentation policy.
 *
 * Original, documented project heuristics. They do NOT reproduce Chess.com's proprietary
 * classification algorithm, and none of the numbers below are official Chess.com thresholds.
 *
 * Method (see EngineMoveClassifier for the searches):
 *   1. baseline = full search of the position BEFORE the move (MultiPV), from the mover's view;
 *   2. played   = the played move's score at the SAME depth: its own MultiPV line when the engine
 *                 listed it, otherwise a root-restricted search (`go depth D searchmoves <move>`);
 *   3. loss     = baseline − played (mover's view), centipawns clamped to ±CP_CLAMP first.
 *
 * Exact, non-overlapping boundaries (loss in centipawns, after clamping):
 *   best        the played move IS the engine's preferred root move
 *   excellent   0  ≤ loss ≤ 10
 *   good        10 < loss ≤ 50
 *   inaccuracy  50 < loss ≤ 100
 *   mistake     100 < loss ≤ 200
 *   blunder     loss > 200
 *
 * Saturation: when both scores are ≥ +DECISIVE_CP (the mover stays clearly winning) or both are
 * ≤ −DECISIVE_CP (the mover was already clearly lost), the result is capped at "inaccuracy":
 * raw centipawn loss inside a decided position says little about the result. This is a bounded
 * rule on evaluations, not a winning probability.
 *
 * Mate scores are never converted to centipawns; they follow separate rules (classifyMate).
 * Insufficient depth, incomplete searches and inconsistent results give "unclassified".
 * great / brilliant / missed-win are reserved for Phase 6 and never assigned here.
 */
import type { UciScore } from '@/engine/engine.types'
import { BOOK_VERDICTS } from './move-classification.types'
import type {
  BadgeKind,
  EngineClassification,
  EngineQuality,
  MateTransition,
  MoverScore,
  RepertoireVerdict,
  UnclassifiedReason,
} from './move-classification.types'

export const CLASSIFICATION_THRESHOLDS = {
  excellentMaxLoss: 10,
  goodMaxLoss: 50,
  inaccuracyMaxLoss: 100,
  mistakeMaxLoss: 200,
  /** Centipawn scores are clamped to ±this before computing a loss. */
  cpClamp: 1000,
  /** Both scores beyond this (same side): the game is decided, cap at inaccuracy. */
  decisiveCp: 400,
  /** Played move scoring more than this above the baseline best: results disagree. */
  inconsistencyToleranceCp: 50,
  /** Minimum depth for either search to classify at all. */
  minDepth: 10,
} as const

export type ClassificationThresholds = typeof CLASSIFICATION_THRESHOLDS

const SERIOUS: ReadonlySet<EngineQuality> = new Set(['inaccuracy', 'mistake', 'blunder'])
const ORDER: readonly EngineQuality[] = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']

/** UCI score at the ROOT of a search where the mover is to move, as a mover score. */
export function toMoverScore(score: UciScore): MoverScore {
  return score.kind === 'cp' ? { kind: 'cp', cp: score.value } : { kind: 'mate', moves: score.value }
}

/** Quality for a centipawn loss (exact boundaries above). */
export function qualityForLoss(loss: number, thresholds: ClassificationThresholds = CLASSIFICATION_THRESHOLDS): EngineQuality {
  if (loss <= thresholds.excellentMaxLoss) return 'excellent'
  if (loss <= thresholds.goodMaxLoss) return 'good'
  if (loss <= thresholds.inaccuracyMaxLoss) return 'inaccuracy'
  if (loss <= thresholds.mistakeMaxLoss) return 'mistake'
  return 'blunder'
}

function capAt(quality: EngineQuality, cap: EngineQuality): EngineQuality {
  return ORDER.indexOf(quality) > ORDER.indexOf(cap) ? cap : quality
}

export interface EngineVerdictInput {
  readonly playedUci: string
  readonly bestUci: string | null
  readonly baseline: MoverScore
  readonly played: MoverScore
  readonly baselineDepth: number
  readonly playedDepth: number
  /** Both searches finished (bestmove received). */
  readonly complete: boolean
}

export interface EngineVerdict {
  readonly status: 'classified' | 'unclassified'
  readonly quality: EngineQuality | null
  readonly reason: UnclassifiedReason | null
  readonly cpLoss: number | null
  readonly mateTransition: MateTransition
}

const unclassified = (reason: UnclassifiedReason, mateTransition: MateTransition = 'none'): EngineVerdict => ({
  status: 'unclassified',
  quality: null,
  reason,
  cpLoss: null,
  mateTransition,
})

const classified = (quality: EngineQuality, cpLoss: number | null, mateTransition: MateTransition): EngineVerdict => ({
  status: 'classified',
  quality,
  reason: null,
  cpLoss,
  mateTransition,
})

/** Classifies one played move from two real evaluations (mover's point of view). */
export function classifyEngineMove(
  input: EngineVerdictInput,
  thresholds: ClassificationThresholds = CLASSIFICATION_THRESHOLDS,
): EngineVerdict {
  if (!input.complete) return unclassified('incomplete')
  if (Math.min(input.baselineDepth, input.playedDepth) < thresholds.minDepth) return unclassified('insufficient-depth')
  const isBest = input.bestUci !== null && input.playedUci === input.bestUci
  const { baseline, played } = input

  // Checkmate on the board after the move: nothing can be better.
  if (played.kind === 'mate' && played.moves === 0) return classified('best', null, 'checkmate-delivered')

  if (baseline.kind === 'mate' || played.kind === 'mate') return classifyMate(baseline, played, isBest, thresholds)

  const clamp = (cp: number): number => Math.max(-thresholds.cpClamp, Math.min(thresholds.cpClamp, cp))
  const best = clamp(baseline.cp)
  const own = clamp(played.cp)
  if (isBest) return classified('best', Math.max(0, best - own), 'none')
  if (own - best > thresholds.inconsistencyToleranceCp) return unclassified('inconsistent')
  const loss = Math.max(0, best - own)
  let quality = qualityForLoss(loss, thresholds)
  const decided =
    (best >= thresholds.decisiveCp && own >= thresholds.decisiveCp) || (best <= -thresholds.decisiveCp && own <= -thresholds.decisiveCp)
  if (decided) quality = capAt(quality, 'inaccuracy')
  return classified(quality, loss, 'none')
}

/**
 * Mate rules (mover's view; "mate +N" = mover mates in N, "mate −N" = mover gets mated in N):
 *   baseline +N, played +M:  best if engine move; M ≤ N excellent; M > N good          (mate-kept)
 *   baseline +N, played cp:  cp ≥ +decisive inaccuracy; cp > 0 mistake; else blunder   (mate-missed)
 *   baseline +N, played −M:  blunder                                                    (mate-reversed)
 *   baseline cp, played +M:  best if engine move, else excellent                        (mate-found)
 *   baseline cp, played −M:  blunder; mistake when baseline ≤ −decisive (already lost)  (mate-allowed)
 *   baseline −N, played −M:  best if engine move; M ≥ N excellent; M < N inaccuracy     (mated-still)
 *   baseline −N, played cp or +M: the played move would beat the engine's best: unclassified (inconsistent)
 */
export function classifyMate(
  baseline: MoverScore,
  played: MoverScore,
  isBest: boolean,
  thresholds: ClassificationThresholds = CLASSIFICATION_THRESHOLDS,
): EngineVerdict {
  if (baseline.kind === 'mate' && baseline.moves > 0) {
    if (played.kind === 'mate' && played.moves > 0) {
      if (isBest) return classified('best', null, 'mate-kept')
      return classified(played.moves <= baseline.moves ? 'excellent' : 'good', null, 'mate-kept')
    }
    if (played.kind === 'cp') {
      const quality: EngineQuality = played.cp >= thresholds.decisiveCp ? 'inaccuracy' : played.cp > 0 ? 'mistake' : 'blunder'
      return classified(quality, null, 'mate-missed')
    }
    return classified('blunder', null, 'mate-reversed')
  }
  if (baseline.kind === 'cp') {
    if (played.kind === 'mate' && played.moves > 0) return classified(isBest ? 'best' : 'excellent', null, 'mate-found')
    if (played.kind === 'mate') return classified(baseline.cp <= -thresholds.decisiveCp ? 'mistake' : 'blunder', null, 'mate-allowed')
    return unclassified('inconsistent')
  }
  // Baseline: the mover is being mated.
  if (played.kind === 'mate' && played.moves < 0) {
    if (isBest) return classified('best', null, 'mated-still')
    return classified(Math.abs(played.moves) >= Math.abs(baseline.moves) ? 'excellent' : 'inaccuracy', null, 'mated-still')
  }
  return unclassified('inconsistent')
}

export const PENDING_ENGINE: EngineClassification = { status: 'pending', quality: null, evidence: null, reason: null }
export const UNAVAILABLE_ENGINE: EngineClassification = { status: 'unavailable', quality: null, evidence: null, reason: null }

export interface BadgeInput {
  readonly repertoire: RepertoireVerdict
  readonly engine: EngineClassification
}

/**
 * Presentation policy for the ONE badge shown on the board and in the move list:
 *   1. a verified serious engine verdict (inaccuracy / mistake / blunder) is never hidden;
 *   2. a move the repertoire marks as a known mistake shows the opening-mistake badge;
 *   3. known opening theory shows the Book badge (even if the engine also approves);
 *   4. otherwise the verified engine quality (best / excellent / good);
 *   5. otherwise pending analysis, or a neutral "unclassified" badge.
 * Both dimensions stay in the data model and are shown together in the feedback panel.
 */
export function primaryBadge(input: BadgeInput): BadgeKind {
  const { repertoire, engine } = input
  const quality = engine.status === 'classified' ? engine.quality : null
  if (quality !== null && SERIOUS.has(quality)) return quality
  if (repertoire === 'known-mistake') return 'opening-mistake'
  if (BOOK_VERDICTS.has(repertoire)) return 'book'
  if (quality !== null) return quality
  if (engine.status === 'pending') return 'pending'
  return 'unclassified'
}
