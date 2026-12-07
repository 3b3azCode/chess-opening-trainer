/**
 * Opponent levels for "Play vs Computer".
 *
 * The engine is always the real full-strength Stockfish (no UCI_LimitStrength, no Skill Level):
 * levels only limit how deep it searches and how willing it is to pick a slightly worse candidate
 * move. They are NOT Elo ratings and the UI never claims one.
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
}

export const PLAY_LEVELS: readonly PlayLevel[] = [
  { id: 'beginner', depth: 1, multiPv: 5, temperature: 220 },
  { id: 'casual', depth: 4, multiPv: 4, temperature: 90 },
  { id: 'club', depth: 8, multiPv: 3, temperature: 40 },
  { id: 'strong', depth: 12, multiPv: 1, temperature: 0 },
  { id: 'maximum', movetimeMs: 2500, multiPv: 1, temperature: 0 },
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
 * - temperature 0 or a single line: the best line.
 * - a forced mate in 1-2 for the engine is always played from `casual` upwards.
 * - otherwise a softmax over the candidate scores, so the best line is the most likely.
 */
export function pickMove(result: AnalysisResult, level: PlayLevel, random: () => number): string | null {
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
