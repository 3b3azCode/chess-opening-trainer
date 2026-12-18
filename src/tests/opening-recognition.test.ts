import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import classificationData from '@/openings/classification/lichess-openings.json'
import { createClassifier, type ClassificationPayload } from '@/openings/classification/classifier'
import { recognizeOpening, type RecognitionInput } from '@/openings/opening.matcher'
import { getAllRepertoires } from '@/openings/repertoire.registry'

const classifier = createClassifier(classificationData as unknown as ClassificationPayload)
const repertoires = getAllRepertoires()

function history(san: readonly string[], startFen?: string): RecognitionInput {
  const chess = startFen === undefined ? new Chess() : new Chess(startFen)
  const fens = [chess.fen()]
  const moves: string[] = []
  for (const move of san) {
    const played = chess.move(move)
    fens.push(played.after)
    moves.push(played.lan)
  }
  return { fens, moves }
}

const recognize = (san: readonly string[], startFen?: string) => recognizeOpening(history(san, startFen), repertoires, classifier)

const ITALIAN = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']

describe('opening recognition', () => {
  it('recognizes the Italian Game root exactly', () => {
    const result = recognize(ITALIAN)
    expect(result.classification?.classification.name).toBe('Italian Game')
    expect(result.classification?.isCurrent).toBe(true)
    expect(result.repertoire.status).toBe('in-repertoire')
    if (result.repertoire.status !== 'in-repertoire') return
    expect(result.repertoire.isApproach).toBe(false)
    expect(result.repertoire.transposed).toBe(false)
    expect(result.repertoire.match.mostSpecific?.id).toBe('italian.fundamentals')
  })

  it('marks positions before the root as approach', () => {
    const result = recognize(['e4'])
    expect(result.repertoire.status).toBe('in-repertoire')
    if (result.repertoire.status === 'in-repertoire') expect(result.repertoire.isApproach).toBe(true)
  })

  it.each([
    [['Bc5', 'c3', 'Nf6', 'd3'], 'italian.giuoco-piano.pianissimo'],
    [['Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4'], 'italian.giuoco-piano.classical'],
    [['Bc5', 'b4'], 'italian.giuoco-piano.evans'],
    [['Nf6', 'd3'], 'italian.two-knights.quiet'],
    [['Nf6', 'Ng5'], 'italian.two-knights.knight-attack'],
    [['Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5', 'Nxf7'], 'italian.two-knights.fried-liver'],
    [['Be7', 'd4'], 'italian.hungarian'],
    [['Nd4', 'Nxd4'], 'italian.blackburne-shilling'],
    [['d6', 'd4'], 'italian.paris-defense'],
    [['f5', 'd4'], 'italian.rousseau-gambit'],
  ])('identifies %j as %s', (moves, variationId) => {
    const result = recognize([...ITALIAN, ...moves])
    expect(result.repertoire.status).toBe('in-repertoire')
    if (result.repertoire.status === 'in-repertoire') expect(result.repertoire.match.mostSpecific?.id).toBe(variationId)
  })

  it('detects a transposition by move order', () => {
    const result = recognize(['e4', 'e5', 'Bc4', 'Nc6', 'Nf3'])
    expect(result.repertoire.status).toBe('in-repertoire')
    if (result.repertoire.status !== 'in-repertoire') return
    expect(result.repertoire.transposed).toBe(true)
    expect(result.repertoire.match.mostSpecific?.id).toBe('italian.fundamentals')
    expect(result.classification?.classification.name).toBe('Italian Game')
  })

  it('reports where the game left the repertoire, keeping the classification', () => {
    const result = recognize([...ITALIAN, 'Bc5', 'Qe2'])
    expect(result.repertoire.status).toBe('left-repertoire')
    if (result.repertoire.status !== 'left-repertoire') return
    expect(result.repertoire.leavingMove).toBe('d1e2')
    expect(result.repertoire.lastIndex).toBe(6)
    expect(result.repertoire.lastMatch.mostSpecific?.id).toBe('italian.giuoco-piano')
    expect(result.classification?.classification.name).toMatch(/^Italian Game/)
  })

  it('classifies unrelated openings without claiming repertoire support', () => {
    // 1.e4 c5 is in the Najdorf repertoire now; the Closed Sicilian (2.Nc3) is not covered.
    const result = recognize(['e4', 'c5', 'Nc3'])
    expect(result.classification?.classification.name).toMatch(/^Sicilian Defense/)
    expect(result.repertoire.status).toBe('not-in-repertoire')
    expect(recognize(['e4', 'c5']).repertoire.status).toBe('in-repertoire')
    expect(recognize(['d4', 'd5']).repertoire.status).toBe('not-in-repertoire')
  })

  it('works from a custom FEN start (no move history)', () => {
    const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'
    const result = recognizeOpening({ fens: [fen], moves: [] }, repertoires, classifier)
    expect(result.repertoire.status).toBe('in-repertoire')
    expect(result.classification?.classification.name).toBe('Italian Game')
  })

  it('follows the displayed history (undo / navigation)', () => {
    const full = history([...ITALIAN, 'Nf6', 'Ng5'])
    const atRoot = { fens: full.fens.slice(0, 6), moves: full.moves.slice(0, 5) }
    const fullResult = recognizeOpening(full, repertoires, classifier)
    const rootResult = recognizeOpening(atRoot, repertoires, classifier)
    if (fullResult.repertoire.status !== 'in-repertoire' || rootResult.repertoire.status !== 'in-repertoire') {
      throw new Error('expected in-repertoire')
    }
    expect(fullResult.repertoire.match.mostSpecific?.id).toBe('italian.two-knights.knight-attack')
    expect(rootResult.repertoire.match.mostSpecific?.id).toBe('italian.fundamentals')
  })

  it('reports ambiguity when unrelated variations share a position', () => {
    const repertoire = repertoires[0]!
    const ambiguous = [...repertoire.graph.nodes.values()].find((node) => repertoire.matchVariations(node.key).ambiguous)
    expect(ambiguous).toBeDefined()
    const match = repertoire.matchVariations(ambiguous!.key)
    expect(match.mostSpecific).toBeNull()
    expect(match.variations.length).toBeGreaterThan(1)
  })

  it('works without a classifier', () => {
    const result = recognizeOpening(history(ITALIAN), repertoires, null)
    expect(result.classification).toBeNull()
    expect(result.repertoire.status).toBe('in-repertoire')
  })
})
