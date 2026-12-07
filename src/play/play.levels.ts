/**
 * Opponent levels for "Play vs Computer" (hybrid, decided by the user 2026-12-07).
 *
 * - beginner, casual: real Stockfish with a shallow search and a softmax over candidate moves.
 *   Their ratings are APPROXIMATE difficulty targets, not measured; the UI labels them so.
 * - club, strong: Stockfish's own `UCI_LimitStrength` + `UCI_Elo`, calibrated by the Stockfish
 *   team (at 60s+0.6s against CCRL-anchored engines). Only the opponent's search is limited;
 *   the coach and every analysis search stay at full strength (see SearchRequest.limitElo).
 * - maximum: unrestricted full strength.
 */
import type { AnalysisResult, UciScore } from '@/engine/engine.types'

export type PlayLevelId = 'beginner' | 'casual' | 'club' | 'strong' | 'maximum'

export interface PlayLevel {
  readonly id: PlayLevelId
  /** Search depth; undefined = use `movetimeMs`. */
  readonly depth?: number
  readonly movetimeMs?: number
  /** Candidate lines requested; the move is picked among them. */
  readonly multiPv: number
  /**
   * Softmax temperature in centipawns: higher = more willing to play a worse candidate.
   * 0 = always the best line.
   */
  readonly temperature: number
  /** Stockfish UCI_Elo for this level's searches; the move played is the engine's bestmove. */
  readonly limitElo?: number
  /** What the UI shows as the rating, and how sure it is. */
  readonly rating: PlayRating
}

export type PlayRating =
  | { readonly kind: 'approximate'; readonly min: number; readonly max: number }
  | { readonly kind: 'calibrated'; readonly elo: number }
  | { readonly kind: 'full' }

export const PLAY_LEVELS: readonly PlayLevel[] = [
  { id: 'beginner', depth: 1, multiPv: 5, temperature: 220, rating: { kind: 'approximate', min: 400, max: 600 } },
  { id: 'casual', depth: 4, multiPv: 4, temperature: 90, rating: { kind: 'approximate', min: 800, max: 1000 } },
  { id: 'club', movetimeMs: 1500, multiPv: 1, temperature: 0, limitElo: 1400, rating: { kind: 'calibrated', elo: 1400 } },
  { id: 'strong', movetimeMs: 1500, multiPv: 1, temperature: 0, limitElo: 2000, rating: { kind: 'calibrated', elo: 2000 } },
  { id: 'maximum', movetimeMs: 2500, multiPv: 1, temperature: 0, rating: { kind: 'full' } },
]

export const DEFAULT_PLAY_LEVEL: PlayLevelId = 'casual'

export function levelById(id: PlayLevelId): PlayLevel {
  return PLAY_LEVELS.find((level) => level.id === id) ?? (PLAY_LEVELS[1] as PlayLevel)
}

const MATE_CP = 100_000

/** Mover-relative centipawn value of a UCI score (mates are mapped to a huge, ordered value). */
export function scoreToCp(score: UciScore): number {
  if (score.kind === 'cp') return score.value
  return score.value > 0 ? MATE_CP - score.value : -MATE_CP - score.value
}

/**
 * Picks the opponent's move from a finished search. Pure: `random` is injected (0 <= r < 1).
 * - Elo-limited levels: the engine's own `bestmove` (Stockfish already picked a weaker move;
 *   its PV line 1 is still the strongest line, so it must not be used).
 * - temperature 0 or a single line: the best line.
 * - a forced mate in 1-2 for the engine is always played from `casual` upwards.
 * - otherwise a softmax over the candidate scores, so the best line is the most likely.
 */
export function pickMove(result: AnalysisResult, level: PlayLevel, random: () => number): string | null {
  if (level.limitElo !== undefined) return result.bestMove ?? result.lines[0]?.pvUci[0] ?? null
  const lines = result.lines.filter((line) => line.pvUci[0] !== undefined)
  const best = lines[0]
  if (best === undefined) return result.bestMove
  if (level.temperature <= 0 || lines.length === 1) return best.pvUci[0] ?? result.bestMove
  if (level.id !== 'beginner' && best.rawScore.kind === 'mate' && best.rawScore.value > 0 && best.rawScore.value <= 2) {
    return best.pvUci[0] ?? null
  }
  const top = scoreToCp(best.rawScore)
  const weights = lines.map((line) => Math.exp(Math.max(-30, (scoreToCp(line.rawScore) - top) / level.temperature)))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let threshold = random() * total
  for (let index = 0; index < lines.length; index += 1) {
    threshold -= weights[index] as number
    if (threshold <= 0) return (lines[index] as (typeof lines)[number]).pvUci[0] ?? null
  }
  return best.pvUci[0] ?? null
}
