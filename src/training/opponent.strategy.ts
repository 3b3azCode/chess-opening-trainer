/**
 * Opponent reply selection. The opponent ONLY plays prepared repertoire replies of the selected
 * scope (never free Stockfish moves); the strategies only decide WHICH prepared reply.
 *
 * Training weights (weighted strategy) are a project convention that favours main lines:
 * principal 3, opponent-branch 2, alternative 2, trap 1. They are NOT real-world popularity
 * figures and are never shown as percentages. Explicit per-edge weights override them.
 *
 * Engine-assisted selection is not implemented in Phase 5.
 */
import type { LineKind, LineRecord } from '@/openings/opening.types'
import type { OpeningPositionKey } from '@/openings/position-key'
import { pickRandom, pickWeighted } from './random'
import type { RandomSource } from './random'
import type { ScopedMove } from './repertoire.validator'
import type { OpponentStrategyId } from './training.types'

export const TRAINING_WEIGHTS: Readonly<Record<LineKind, number>> = {
  principal: 3,
  'opponent-branch': 2,
  alternative: 2,
  trap: 1,
}

export interface OpponentContext {
  readonly strategy: OpponentStrategyId
  readonly random: RandomSource
  /** Line being followed (fixed strategy / Learn) and the number of plies already played. */
  readonly targetLine: LineRecord | null
  readonly ply: number
  /** Terminal positions reachable after each candidate (for coverage of unplayed branches). */
  readonly terminalsAfter: (candidate: ScopedMove) => ReadonlySet<OpeningPositionKey>
  /** Terminal positions already completed in this session. */
  readonly completedTerminals: ReadonlySet<OpeningPositionKey>
  /** Session mistakes by position key (weakness strategy). */
  readonly mistakesByKey: ReadonlyMap<OpeningPositionKey, number>
  /** Positions reachable after each candidate (weakness strategy). */
  readonly positionsAfter?: (candidate: ScopedMove) => Iterable<OpeningPositionKey>
  readonly weights?: Readonly<Record<string, number>>
}

export function trainingWeight(candidate: ScopedMove, weights?: Readonly<Record<string, number>>): number {
  const explicit = weights?.[candidate.edge.id]
  if (explicit !== undefined) return explicit
  return Math.max(1, ...candidate.lineKinds.map((kind) => TRAINING_WEIGHTS[kind]))
}

/** Candidates leading to at least one terminal not completed yet (all candidates if none). */
export function preferUncovered(candidates: readonly ScopedMove[], context: OpponentContext): readonly ScopedMove[] {
  const fresh = candidates.filter((candidate) =>
    [...context.terminalsAfter(candidate)].some((terminal) => !context.completedTerminals.has(terminal)),
  )
  return fresh.length > 0 ? fresh : candidates
}

/** Chooses the opponent's reply; null when there is no prepared reply. */
export function chooseOpponentMove(candidates: readonly ScopedMove[], context: OpponentContext): ScopedMove | null {
  if (candidates.length === 0) return null

  // A line being followed always wins while the game is still on it.
  const lineMove = context.targetLine?.plies[context.ply]
  if (lineMove !== undefined) {
    const onLine = candidates.find((candidate) => candidate.edge.uci === lineMove.uci)
    if (onLine !== undefined) return onLine
  }

  switch (context.strategy) {
    case 'fixed': {
      const principal = candidates.find((candidate) => candidate.lineKinds.includes('principal'))
      return principal ?? candidates[0]!
    }
    case 'weighted': {
      const pool = preferUncovered(candidates, context)
      return pickWeighted(pool, (candidate) => trainingWeight(candidate, context.weights), context.random) ?? null
    }
    case 'weakness': {
      const positionsAfter = context.positionsAfter
      if (positionsAfter !== undefined && context.mistakesByKey.size > 0) {
        const scored = candidates.map((candidate) => {
          let score = 0
          for (const key of positionsAfter(candidate)) score += context.mistakesByKey.get(key) ?? 0
          return { candidate, score }
        })
        const best = Math.max(...scored.map((item) => item.score))
        if (best > 0) return pickRandom(scored.filter((item) => item.score === best).map((item) => item.candidate), context.random) ?? null
      }
      return pickRandom(preferUncovered(candidates, context), context.random) ?? null
    }
    case 'random':
    default:
      return pickRandom(preferUncovered(candidates, context), context.random) ?? null
  }
}
