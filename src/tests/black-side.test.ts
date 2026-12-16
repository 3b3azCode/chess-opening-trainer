/** An opening played as Black works end to end: graph roles, training sessions, configuration. */
import { describe, expect, it } from 'vitest'
import { buildRepertoireGraph } from '@/openings/repertoire.graph'
import { RepertoireService } from '@/openings/repertoire.service'
import { configFromParams, configToParams, defaultConfig, validateConfig } from '@/training/training.config'
import { TrainingSession } from '@/training/training.session'
import type { TrainingConfig } from '@/training/training.types'
import { blackTestOpening } from './helpers/black-opening'
import { ManualTimers, moveFromSan } from './helpers/training'

const { graph, issues } = buildRepertoireGraph(blackTestOpening)
const repertoire = new RepertoireService(graph!)

function session(overrides: Partial<TrainingConfig> = {}) {
  const timers = new ManualTimers()
  const config: TrainingConfig = { ...defaultConfig(blackTestOpening.id, overrides.mode ?? 'guided', 'b'), engineFeedback: false, seed: 3, ...overrides }
  const s = new TrainingSession(config, { repertoire, timers, classifier: null })
  return {
    s,
    timers,
    play: (san: string) => s.attemptMove(moveFromSan(s.chess.getSnapshot().fen, san)),
    sans: () => s.chess.getSnapshot().moves.map((move) => move.san),
  }
}

describe('a Black repertoire', () => {
  it('builds without issues; Black moves are the repertoire, White moves the opponent', () => {
    expect(issues).toEqual([])
    const line = repertoire.getLines('test-black.advance').find((candidate) => candidate.id === 'tb.advance')!
    const roles = Object.fromEntries(line.plies.map((ply) => [ply.label, ply.role]))
    expect(roles['3.e5']).toBe('opponent')
    expect(roles['3...Bf5']).toBe('primary')
    expect(roles['5...c5']).toBe('primary')
    expect(repertoire.getRootNode().turn).toBe('w')
  })

  it('a practice session opens with White\'s move, then waits for Black', () => {
    const h = session({ scope: { kind: 'variation', variationId: 'test-black.exchange' }, length: { kind: 'rounds', count: 1 } })
    h.s.start()
    expect(h.s.getState().phase).toBe('opponent-thinking')
    h.timers.flush(1)
    expect(h.sans()).toEqual(['e4'])
    expect(h.s.getState().phase).toBe('awaiting-move')
    expect(h.play('c6')).toBe(true)
    for (const san of ['d5', 'cxd5', 'Nc6', 'Nf6']) {
      h.timers.flush(1)
      expect(h.play(san), san).toBe(true)
    }
    h.timers.flush()
    expect(h.sans()).toEqual(['e4', 'c6', 'd4', 'd5', 'exd5', 'cxd5', 'Bd3', 'Nc6', 'c3', 'Nf6'])
    expect(h.s.getState().phase).toBe('completed')
  })

  it('a Learn session follows the line from Black\'s side', () => {
    const h = session({ mode: 'learn', scope: { kind: 'variation', variationId: 'test-black.advance' }, lineId: 'tb.advance' })
    h.s.start()
    h.timers.flush(1)
    expect(h.sans()).toEqual(['e4'])
    for (const san of ['c6', 'd5', 'Bf5', 'e6', 'c5']) {
      expect(h.play(san), san).toBe(true)
      h.timers.flush(1)
    }
    expect(h.sans()).toEqual(['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5'])
  })

  it('takes its side from the opening, also from a link that does not name it', () => {
    expect(validateConfig(defaultConfig(blackTestOpening.id, 'guided', 'b'), repertoire)).toEqual([])
    expect(validateConfig(defaultConfig(blackTestOpening.id, 'guided'), repertoire)).toContain('side-not-supported')
    const params = configToParams({ ...defaultConfig(blackTestOpening.id, 'learn', 'b'), lineId: 'tb.advance' })
    const sideOf = (id: string) => (id === blackTestOpening.id ? blackTestOpening.trainingSide : undefined)
    const config = configFromParams(params, 'learn', 'italian-game', sideOf)
    expect(config).toMatchObject({ openingId: 'test-black', side: 'b', lineId: 'tb.advance' })
    expect(validateConfig(config, repertoire)).toEqual([])
    // Without a known side (unknown opening), White as before.
    expect(configFromParams(new URLSearchParams('opening=x'), 'learn', 'italian-game', sideOf).side).toBe('w')
  })
})
