/** Helpers for training-domain tests: manual timers, sessions on the real Italian Game data. */
import { parseUci, sanToUci } from '@/chess'
import type { MoveInput } from '@/chess'
import { getRepertoire } from '@/openings/repertoire.registry'
import type { MoveClassifierPort } from '@/training/engine-classifier'
import { defaultConfig } from '@/training/training.config'
import { TrainingSession } from '@/training/training.session'
import type { TimerPort } from '@/training/training.session'
import type { TrainingConfig } from '@/training/training.types'

export const repertoire = getRepertoire('italian-game')!

/** Timers that only fire when the test says so. */
export class ManualTimers implements TimerPort {
  private seq = 0
  readonly pending = new Map<number, { callback: () => void; ms: number }>()

  set(callback: () => void, ms: number): unknown {
    const id = ++this.seq
    this.pending.set(id, { callback, ms })
    return id
  }

  clear(handle: unknown): void {
    this.pending.delete(handle as number)
  }

  /** Runs every pending timer (and the ones they schedule), up to a safety limit. */
  flush(limit = 50): void {
    for (let i = 0; i < limit && this.pending.size > 0; i += 1) {
      const [id, entry] = this.pending.entries().next().value as [number, { callback: () => void; ms: number }]
      this.pending.delete(id)
      entry.callback()
    }
  }
}

export interface SessionHarness {
  readonly session: TrainingSession
  readonly timers: ManualTimers
  /** Plays a SAN move as the trainee; returns whether it was committed. */
  play: (san: string) => boolean
  /** Lets the opponent reply (runs pending timers). */
  reply: () => void
  sans: () => string[]
}

export function moveFromSan(fen: string, san: string): MoveInput {
  const uci = sanToUci(fen, san)
  if (!uci.ok) throw new Error(`illegal SAN ${san} in ${fen}`)
  const parsed = parseUci(uci.value)
  if (!parsed.ok) throw new Error(uci.value)
  return parsed.value
}

let ids = 0

export function harness(
  overrides: Partial<TrainingConfig> = {},
  options: { classifier?: MoveClassifierPort; now?: () => number } = {},
): SessionHarness {
  const timers = new ManualTimers()
  const config: TrainingConfig = { ...defaultConfig('italian-game', overrides.mode ?? 'guided'), engineFeedback: false, seed: 7, ...overrides }
  const session = new TrainingSession(config, {
    repertoire,
    timers,
    classifier: options.classifier ?? null,
    now: options.now,
    createId: () => `t${++ids}`,
  })
  return {
    session,
    timers,
    play: (san) => session.attemptMove(moveFromSan(session.chess.getSnapshot().fen, san)),
    reply: () => timers.flush(),
    sans: () => session.chess.getSnapshot().moves.map((move) => move.san),
  }
}
