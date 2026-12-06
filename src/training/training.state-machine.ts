/**
 * Explicit training state machine. Every phase change of a TrainingSession goes through
 * `transition()`, so impossible sequences (two opponent moves, a move during the opponent's
 * turn, scoring after completion) are rejected in one place and are testable.
 *
 * Restart is not a transition: it creates a new session id and a fresh state.
 *
 *   idle ─► initializing ─► awaiting-move ◄──────────────┐
 *                │              │   ▲  │                  │
 *                │              │   │  └─► feedback ──────┤ (retry / hint / reveal)
 *                │              ▼   │                     │
 *                └──────► opponent-thinking ──────────────┘
 *                               │
 *                               ▼
 *                         round-complete ─► initializing (next round) │ completed
 *   any active phase ⇄ paused;  any phase ─► error;  active phases ─► completed (user ends)
 */
import type { TrainingPhase } from './training.types'

const ACTIVE: readonly TrainingPhase[] = ['awaiting-move', 'feedback', 'opponent-thinking', 'round-complete']

export const TRANSITIONS: Readonly<Record<TrainingPhase, readonly TrainingPhase[]>> = {
  idle: ['initializing', 'error'],
  initializing: ['awaiting-move', 'opponent-thinking', 'round-complete', 'completed', 'error'],
  'awaiting-move': ['awaiting-move', 'feedback', 'opponent-thinking', 'round-complete', 'paused', 'completed', 'error'],
  feedback: ['awaiting-move', 'feedback', 'opponent-thinking', 'round-complete', 'paused', 'completed', 'error'],
  'opponent-thinking': ['awaiting-move', 'round-complete', 'paused', 'completed', 'error'],
  // round-complete → awaiting-move: Learn mode "repeat this position" rewinds into the round.
  'round-complete': ['initializing', 'awaiting-move', 'completed', 'error'],
  paused: ['awaiting-move', 'feedback', 'opponent-thinking', 'round-complete', 'completed', 'error'],
  completed: [],
  error: [],
}

export function canTransition(from: TrainingPhase, to: TrainingPhase): boolean {
  return TRANSITIONS[from].includes(to)
}

export class InvalidTransitionError extends Error {
  constructor(from: TrainingPhase, to: TrainingPhase) {
    super(`Invalid training transition: ${from} → ${to}`)
    this.name = 'InvalidTransitionError'
  }
}

/** Returns `to` or throws for a transition the machine does not allow. */
export function transition(from: TrainingPhase, to: TrainingPhase): TrainingPhase {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to)
  return to
}

/** Phases in which the user may submit a move (still subject to turn and liveness checks). */
export function acceptsPlayerMove(phase: TrainingPhase): boolean {
  return phase === 'awaiting-move' || phase === 'feedback'
}

export function isActive(phase: TrainingPhase): boolean {
  return ACTIVE.includes(phase)
}

export function isFinished(phase: TrainingPhase): boolean {
  return phase === 'completed' || phase === 'error'
}
