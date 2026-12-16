/**
 * A tiny repertoire for BLACK, used only by tests to prove that a Black opening works end to end
 * (graph roles, training from Black's side, configuration and links). It is not registered in the
 * app and is not teaching content: the moves are legal and standard, the texts are placeholders.
 */
import type { OpeningDefinition } from '@/openings/opening.types'

const START = '1.e4 c6 2.d4 d5'
const END = { kind: 'theory-limit', title: 'Test endpoint', summary: 'End of the test line.' } as const

export const blackTestOpening: OpeningDefinition = {
  id: 'test-black',
  name: 'Test Black Opening',
  description: 'Test data for a repertoire played as Black.',
  startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  rootMoves: START,
  trainingSide: 'b',
  eco: [],
  difficulty: 'beginner',
  styles: ['positional'],
  objectives: ['Test objective'],
  strategicIdeas: ['Test idea'],
  categories: [{ id: 'main', icon: 'book', tone: 'sky', name: 'Main', description: 'Test category.' }],
  sources: [{ id: 'test', title: 'Test data', url: 'https://example.invalid', license: 'CC0-1.0', usage: 'Tests only.' }],
  dataVersion: '0.0.0-test',
  variations: [
    {
      id: 'test-black.advance',
      parentId: null,
      name: 'Advance',
      category: 'main',
      track: 'main',
      startMoves: `${START} 3.e5`,
      description: 'Test variation.',
      difficulty: 'beginner',
      styles: ['positional'],
      strategicThemes: [],
      tacticalThemes: [],
      lines: [
        { id: 'tb.advance', name: 'Advance main', kind: 'principal', moves: `${START} 3.e5 Bf5 4.Nf3 e6 5.Be2 c5`, endpoint: END, sources: ['test'] },
        { id: 'tb.advance-nc3', name: 'Advance 4.Nc3', kind: 'opponent-branch', moves: `${START} 3.e5 Bf5 4.Nc3 e6 5.g4 Bg6`, endpoint: END, sources: ['test'] },
      ],
    },
    {
      id: 'test-black.exchange',
      parentId: null,
      name: 'Exchange',
      category: 'main',
      track: 'main',
      startMoves: `${START} 3.exd5`,
      description: 'Test variation.',
      difficulty: 'beginner',
      styles: ['positional'],
      strategicThemes: [],
      tacticalThemes: [],
      lines: [{ id: 'tb.exchange', name: 'Exchange main', kind: 'principal', moves: `${START} 3.exd5 cxd5 4.Bd3 Nc6 5.c3 Nf6`, endpoint: END, sources: ['test'] }],
    },
  ],
}
