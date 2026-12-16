/** Caro-Kann repertoire data (played as Black): validation, classification, engine checks. */
import { describe, expect, it } from 'vitest'
import classificationData from '@/openings/classification/lichess-openings.json'
import engineChecks from '@/openings/data/caro-kann/engine-checks.json'
import { caroKann } from '@/openings/data/caro-kann/index'
import { buildRepertoireGraph } from '@/openings/repertoire.graph'
import { getRepertoire } from '@/openings/repertoire.registry'

const classification = new Map(
  (classificationData.entries as unknown as [string, string, string, string][]).map(([key, eco, name]) => [key, { eco, name }]),
)
const repertoire = getRepertoire('caro-kann')!

describe('Caro-Kann data', () => {
  it('builds without validation issues and is trained as Black', () => {
    expect(buildRepertoireGraph(caroKann).issues).toEqual([])
    expect(repertoire.opening.trainingSide).toBe('b')
    expect(repertoire.getVariations().map((variation) => variation.id)).toEqual(['caro.fundamentals', 'caro.classical', 'caro.advance', 'caro.advance.van-der-wiel', 'caro.advance.tal', 'caro.advance.bayonet', 'caro.exchange', 'caro.panov', 'caro.two-knights', 'caro.maroczy', 'caro.accelerated-panov'])
  })

  it('makes every Black move a repertoire move and every White move an opponent move', () => {
    for (const line of repertoire.graph.lines.values()) {
      if (line.kind === 'trap') continue // trap lines show moves Black should not play
      for (const ply of line.plies) {
        if (ply.color === 'w') expect(ply.role, `${line.id} ${ply.label}`).toBe('opponent')
        else expect(['primary', 'alternative'], `${line.id} ${ply.label}`).toContain(ply.role)
      }
    }
  })

  it('names and ECO codes match the lichess classification at each variation start', () => {
    for (const variation of repertoire.getVariations()) {
      if (variation.classificationName === undefined) continue
      const entry = classification.get(variation.startKey)
      expect(entry, variation.id).toBeDefined()
      expect(entry?.name, variation.id).toBe(variation.classificationName)
      expect(entry?.eco, variation.id).toBe(variation.eco)
    }
  })

  it('declares exactly the Caro-Kann ECO codes the repertoire reaches', () => {
    const reached = new Set<string>()
    // Trap lines show moves outside the repertoire (4...Nd7 reaches the Karpov Variation, B17): skip them.
    for (const line of repertoire.graph.lines.values()) {
      if (line.kind === 'trap') continue
      for (const ply of line.plies) {
        const entry = classification.get(ply.toKey)
        if (entry !== undefined && !repertoire.graph.nodes.get(ply.toKey)?.isApproach) reached.add(entry.eco)
      }
    }
    // Other openings' codes can be reached by transposition (7.Bd3 in the Panov reaches a Nimzo-Indian, E54).
    expect([...reached].filter((eco) => eco.startsWith('B1')).sort()).toEqual([...caroKann.eco].sort())
  })

  it('joins 3.Nd2 and 3.Nc3 in one Classical position', () => {
    const viaNd2 = repertoire.graph.lines.get('ck.fund.nd2')!
    const viaNc3 = repertoire.graph.lines.get('ck.classical.main')!
    expect(viaNd2.endKey).toBe(viaNc3.plies[7]!.toKey)
    expect(repertoire.matchVariations(viaNd2.endKey).mostSpecific?.id).toBe('caro.classical')
  })

  it('has a recorded engine check for every requested claim, on the exact position', () => {
    expect(engineChecks.engine.name).toMatch(/^Stockfish \d+/)
    expect(engineChecks.dataVersion).toBe(caroKann.dataVersion)
    let requested = 0
    for (const line of repertoire.graph.lines.values()) {
      for (const request of line.engineChecks) {
        requested += 1
        const record = engineChecks.checks.find((check) => check.lineId === line.id && check.label === request.label)
        expect(record, `${line.id} ${request.label}`).toBeDefined()
        expect(record?.key).toBe(line.plies.find((ply) => ply.label === request.label)!.toKey)
        expect(record?.claim).toBe(request.claim)
        expect(record?.depth ?? 0).toBeGreaterThanOrEqual(18)
        // "Close to equal": within half a pawn either way.
        expect(Math.abs(record?.scoreCp ?? Infinity), `${line.id} ${request.label}`).toBeLessThanOrEqual(50)
      }
    }
    expect(engineChecks.checks).toHaveLength(requested)
    expect(engineChecks.audit.flagged).toEqual([])
  })
})
