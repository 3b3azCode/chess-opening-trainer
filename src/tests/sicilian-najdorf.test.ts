/** Sicilian Najdorf repertoire data (played as Black): validation, classification, engine checks. */
import { describe, expect, it } from 'vitest'
import classificationData from '@/openings/classification/lichess-openings.json'
import engineChecks from '@/openings/data/sicilian-najdorf/engine-checks.json'
import { sicilianNajdorf } from '@/openings/data/sicilian-najdorf/index'
import { buildRepertoireGraph } from '@/openings/repertoire.graph'
import { getRepertoire, listOpenings } from '@/openings/repertoire.registry'
import { getEngineChecks } from '@/openings/engine-checks'

const classification = new Map(
  (classificationData.entries as unknown as [string, string, string, string][]).map(([key, eco, name]) => [key, { eco, name }]),
)
const repertoire = getRepertoire('sicilian-najdorf')!

describe('Sicilian Najdorf data', () => {
  it('builds without validation issues and is trained as Black', () => {
    expect(buildRepertoireGraph(sicilianNajdorf).issues).toEqual([])
    expect(repertoire.opening.trainingSide).toBe('b')
    expect(repertoire.getVariations().map((variation) => variation.id)).toEqual([
      'najdorf.fundamentals',
      'najdorf.english-attack',
      'najdorf.bg5',
      'najdorf.be2',
      'najdorf.bc4',
    ])
  })

  it('makes every Black move a repertoire move and every White move an opponent move', () => {
    for (const line of repertoire.graph.lines.values()) {
      for (const ply of line.plies) {
        if (ply.color === 'w') expect(ply.role, `${line.id} ${ply.label}`).toBe('opponent')
        else expect(['primary', 'alternative'], `${line.id} ${ply.label}`).toContain(ply.role)
      }
    }
    // 8...Be7 is Black's alternative to the main 8...h5.
    expect(repertoire.graph.lines.get('nj.ea.be7')!.plies.find((ply) => ply.label === '8...Be7')!.role).toBe('alternative')
    // 7...Be7 is Black's alternative to the Poisoned Pawn 7...Qb6.
    expect(repertoire.graph.lines.get('nj.bg5.be7')!.plies.find((ply) => ply.label === '7...Be7')!.role).toBe('alternative')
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

  it('declares exactly the Sicilian ECO codes the repertoire reaches', () => {
    const reached = new Set<string>()
    for (const line of repertoire.graph.lines.values()) {
      for (const ply of line.plies) {
        const entry = classification.get(ply.toKey)
        if (entry !== undefined && !repertoire.graph.nodes.get(ply.toKey)?.isApproach) reached.add(entry.eco)
      }
    }
    expect([...reached].filter((eco) => /^B[2-9]/.test(eco)).sort()).toEqual([...sicilianNajdorf.eco].sort())
  })

  it('has a recorded engine check for every requested claim, on the exact position', () => {
    expect(engineChecks.engine.name).toMatch(/^Stockfish \d+/)
    expect(engineChecks.dataVersion).toBe(sicilianNajdorf.dataVersion)
    let requested = 0
    for (const line of repertoire.graph.lines.values()) {
      for (const request of line.engineChecks) {
        requested += 1
        const record = engineChecks.checks.find((check) => check.lineId === line.id && check.label === request.label)
        expect(record, `${line.id} ${request.label}`).toBeDefined()
        expect(record?.key).toBe(line.plies.find((ply) => ply.label === request.label)!.toKey)
        expect(record?.claim).toBe(request.claim)
        expect(record?.depth ?? 0).toBeGreaterThanOrEqual(18)
        expect(Math.abs(record?.scoreCp ?? Infinity), `${line.id} ${request.label}`).toBeLessThanOrEqual(50)
      }
    }
    expect(engineChecks.checks).toHaveLength(requested)
    expect(engineChecks.audit.flagged).toEqual([])
  })

  it('serves its engine checks to the app, like every registered opening', () => {
    expect(getEngineChecks('sicilian-najdorf')?.checks).toHaveLength(engineChecks.checks.length)
    for (const opening of listOpenings()) expect(getEngineChecks(opening.id), opening.id).not.toBeNull()
  })
})
