import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import classificationData from '@/openings/classification/lichess-openings.json'
import engineChecks from '@/openings/data/italian-game/engine-checks.json'
import { italianGame } from '@/openings/data/italian-game/index'
import type { LineDefinition, OpeningDefinition, VariationDefinition } from '@/openings/opening.types'
import { parseLine } from '@/openings/line.parser'
import type { ReplayMemo } from '@/openings/line.parser'
import { requireOpeningPositionKey } from '@/openings/position-key'
import { buildRepertoireGraph } from '@/openings/repertoire.graph'
import { getRepertoire, listOpenings } from '@/openings/repertoire.registry'

const classification = new Map(
  (classificationData.entries as unknown as [string, string, string, string][]).map(([key, eco, name]) => [key, { eco, name }]),
)

function keyAfter(...san: string[]): string {
  const chess = new Chess()
  for (const move of san) chess.move(move)
  return requireOpeningPositionKey(chess.fen())
}

const repertoire = getRepertoire('italian-game')!

describe('Italian Game data', () => {
  it('builds without validation issues', () => {
    const { graph, issues } = buildRepertoireGraph(italianGame)
    expect(issues).toEqual([])
    expect(graph).not.toBeNull()
    expect(listOpenings().map((opening) => opening.id)).toEqual(['italian-game', 'caro-kann', 'sicilian-najdorf'])
  })

  it('covers all required modules', () => {
    const ids = repertoire.getVariations().map((variation) => variation.id)
    for (const id of [
      'italian.fundamentals',
      'italian.giuoco-piano.classical',
      'italian.giuoco-piano.pianissimo',
      'italian.two-knights.quiet',
      'italian.two-knights.knight-attack',
      'italian.two-knights.fried-liver',
      'italian.giuoco-piano.evans',
      'italian.hungarian',
      'italian.blackburne-shilling',
    ]) {
      expect(ids).toContain(id)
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

  it('declares only ECO codes that the repertoire actually reaches', () => {
    const reached = new Set<string>()
    for (const node of repertoire.graph.nodes.values()) {
      const entry = classification.get(node.key)
      if (entry !== undefined && !node.isApproach) reached.add(entry.eco)
    }
    for (const eco of italianGame.eco) expect(reached, eco).toContain(eco)
  })

  it('gives every line an explicit endpoint and every teaching line a useful length', () => {
    for (const line of repertoire.graph.lines.values()) {
      expect(line.endpoint.title.length, line.id).toBeGreaterThan(0)
      expect(line.endpoint.summary.length, line.id).toBeGreaterThan(0)
      expect(repertoire.getEndpointLines(line.endKey)).toContainEqual(line)
    }
    const metrics = repertoire.coverage()
    expect(metrics.longestPrincipalMoves).toBeGreaterThanOrEqual(10)
    expect(metrics.longestPrincipalMoves).toBeLessThanOrEqual(15)
  })

  it('reports coverage metrics derived from the graph', () => {
    const metrics = repertoire.coverage()
    expect(metrics.positions).toBe(repertoire.graph.nodes.size)
    expect(metrics.edges).toBe(repertoire.graph.edges.size)
    expect(metrics.lines).toBe(repertoire.graph.lines.size)
    expect(metrics.trapLines).toBeGreaterThan(0)
    expect(metrics.transpositions).toBeGreaterThan(0)
  })
})

describe('recorded engine checks', () => {
  const checks = engineChecks.checks
  it('exist for every requested check, on the exact position, with metadata', () => {
    expect(engineChecks.engine.name).toMatch(/^Stockfish \d+/)
    expect(engineChecks.engine.nnue.length).toBeGreaterThan(0)
    expect(engineChecks.dataVersion).toBe(italianGame.dataVersion)
    for (const line of repertoire.graph.lines.values()) {
      for (const request of line.engineChecks) {
        const record = checks.find((check) => check.lineId === line.id && check.label === request.label)
        expect(record, `${line.id} ${request.label}`).toBeDefined()
        const ply = line.plies.find((candidate) => candidate.label === request.label)!
        expect(record?.key).toBe(ply.toKey)
        expect(record?.claim).toBe(request.claim)
        expect(record?.perspective).toBe('white')
        expect(record?.depth ?? 0).toBeGreaterThanOrEqual(18)
      }
    }
    expect(checks.length).toBe([...repertoire.graph.lines.values()].reduce((sum, line) => sum + line.engineChecks.length, 0))
  })
})

describe('graph validation rejects invalid content', () => {
  const variant = (mutate: (opening: { variations: VariationDefinition[] }) => void): OpeningDefinition => {
    const copy = structuredClone(italianGame) as unknown as { variations: VariationDefinition[] }
    mutate(copy)
    return copy as unknown as OpeningDefinition
  }
  const line = (opening: { variations: VariationDefinition[] }, variationId: string, index: number) =>
    opening.variations.find((variation) => variation.id === variationId)!.lines[index] as { -readonly [K in keyof LineDefinition]: LineDefinition[K] }

  it.each([
    ['an illegal move', (o: { variations: VariationDefinition[] }) => { line(o, 'italian.fundamentals', 0).moves += ' 3...Qxh1' }, /Illegal move/],
    ['a note on a move that is not in the line', (o: { variations: VariationDefinition[] }) => { line(o, 'italian.fundamentals', 0).notes = { '9.Zz9': { text: 'x' } } }, /not a move of this line/],
    ['an unknown source', (o: { variations: VariationDefinition[] }) => { line(o, 'italian.fundamentals', 0).sources = ['nope'] }, /Unknown source/],
    ['a line that does not start at its variation', (o: { variations: VariationDefinition[] }) => { line(o, 'italian.hungarian', 0).moves = '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3' }, /does not start with/],
    ['an unknown transposition target', (o: { variations: VariationDefinition[] }) => { line(o, 'italian.hungarian', 3).endpoint = { kind: 'transposition', title: 'x', summary: 'x', transposesTo: 'italian.nope' } }, /unknown variation/],
    ['an invalid arrow', (o: { variations: VariationDefinition[] }) => { line(o, 'italian.fundamentals', 0).notes = { '3.Bc4': { text: 'x', arrows: ['z9a1'] } } }, /Invalid arrow/],
    ['two primary moves for one position', (o: { variations: VariationDefinition[] }) => {
      const hungarian = o.variations.find((variation) => variation.id === 'italian.hungarian')! as unknown as { lines: LineDefinition[] }
      hungarian.lines = [...hungarian.lines, { id: 'x', name: 'x', kind: 'alternative', moves: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Be7 4.c3', roles: { '4.c3': 'primary' }, endpoint: { kind: 'theory-limit', title: 'x', summary: 'x' } }]
    }, /Two primary moves/],
  ])('%s', (_name, mutate, message) => {
    const { issues } = buildRepertoireGraph(variant(mutate))
    expect(issues.some((issue) => message.test(issue.message))).toBe(true)
  })
})

describe('RepertoireService', () => {
  it('separates the approach from the opening root', () => {
    expect(repertoire.getNode(keyAfter('e4'))?.isApproach).toBe(true)
    expect(repertoire.getRootNode().key).toBe(keyAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4'))
    expect(repertoire.getRootNode().isApproach).toBe(false)
  })

  it('lists the prepared opponent replies after 3.Bc4', () => {
    const replies = repertoire.getOpponentResponses(repertoire.getRootNode().key).map((edge) => edge.san)
    for (const san of ['Bc5', 'Nf6', 'Be7', 'Nd4', 'd6', 'f5', 'h6']) expect(replies).toContain(san)
  })

  it('answers role queries in the context of a variation', () => {
    const afterBc5 = keyAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5')
    expect(repertoire.getPrimaryMoves(afterBc5, 'italian.giuoco-piano.pianissimo').map((edge) => edge.san)).toEqual(['c3'])
    expect(repertoire.getMoveRole(afterBc5, 'b2b4', 'italian.giuoco-piano.evans')).toBe('primary')
    expect(repertoire.isRepertoireMove(afterBc5, 'd1e2')).toBe(false)
    const trapKey = keyAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4')
    expect(repertoire.getMoveRole(trapKey, 'f3e5', 'italian.blackburne-shilling')).toBe('mistake')
  })

  it('finds the most specific variation and its ancestry', () => {
    const key = keyAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7')
    const match = repertoire.matchVariations(key)
    expect(match.mostSpecific?.id).toBe('italian.two-knights.fried-liver')
    expect(repertoire.getAncestry('italian.two-knights.fried-liver').map((variation) => variation.id)).toEqual([
      'italian.two-knights',
      'italian.two-knights.knight-attack',
      'italian.two-knights.fried-liver',
    ])
    expect(repertoire.isDescendantOf('italian.two-knights.fried-liver', 'italian.two-knights')).toBe(true)
  })

  it('joins transposed move orders in one position', () => {
    const viaC3 = keyAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3')
    const viaD3 = keyAfter('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'Nf6', 'c3')
    expect(viaC3).toBe(viaD3)
    expect(repertoire.isTransposition(viaC3)).toBe(true)
    expect(repertoire.matchVariations(viaC3).variations.map((variation) => variation.id)).toContain('italian.giuoco-piano.pianissimo')
  })

  it('returns notes and principal lines', () => {
    const principal = repertoire.getPrincipalLine('italian.giuoco-piano.pianissimo')
    expect(principal?.kind).toBe('principal')
    const ply = principal!.plies.find((candidate) => candidate.label === '5.d3')!
    expect(repertoire.getNote(ply.edgeId, 'italian.giuoco-piano.pianissimo')?.text.length).toBeGreaterThan(0)
    expect(repertoire.getTrapLines().length).toBeGreaterThan(0)
  })
})

describe('shared replay of common first moves', () => {
  it('gives the same plies and errors as replaying every line alone', () => {
    const memo: ReplayMemo = new Map()
    const { startFen, variations } = italianGame
    const texts = variations.flatMap((variation) => [variation.startMoves, ...variation.lines.map((line) => line.moves)])
    for (const text of [...texts, '1.e4 e5 2.Nf3 Nc6 3.Ke3', '1.e4 e5 3.Nf3', '1.e4 e5 2.Nf3+', '1.e4 e5 2.Nf3 Nc6 3.Ke3']) {
      expect(parseLine(startFen, text, memo)).toEqual(parseLine(startFen, text))
    }
    expect(memo.size).toBeLessThan(texts.join(' ').split(/\s+/).length / 2)
  })
})
