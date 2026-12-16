import type { OpeningDefinition } from '../../opening.types.ts'
import { caroAdvance } from './advance.ts'
import { caroClassical } from './classical.ts'
import { caroBayonet, caroTal, caroVanDerWiel } from './advance-systems.ts'
import { caroExchange, caroPanov } from './exchange.ts'
import { caroAcceleratedPanov, caroMaroczy, caroTwoKnights } from './other-systems.ts'
import { caroFundamentals } from './fundamentals.ts'

const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/**
 * The Caro-Kann Defense repertoire for Black (1.e4 c6 2.d4 d5).
 * Move choices follow the most played master moves in the Lichess masters database;
 * names and ECO codes come from the lichess chess-openings dataset.
 */
export const caroKann: OpeningDefinition = {
  id: 'caro-kann',
  name: 'Caro-Kann Defense',
  description:
    'A solid answer to 1.e4. Black prepares ...d5 with ...c6, challenges White\'s center at once and develops the light-squared bishop before closing the position with ...e6. It teaches sound pawn structures, patient development and the right moment for a pawn break.',
  startFen: STANDARD_FEN,
  rootMoves: '1.e4 c6',
  trainingSide: 'b',
  eco: ['B10', 'B11', 'B12', 'B13', 'B14', 'B15', 'B18', 'B19'],
  difficulty: 'beginner',
  styles: ['solid', 'positional'],
  objectives: [
    'Challenge White\'s center at once with ...c6 and ...d5',
    'Develop the c8-bishop before playing ...e6',
    'Know how to meet 3.Nc3 or 3.Nd2, 3.e5 and 3.exd5, and White\'s other systems',
    'Find the pawn break that fits the structure: ...c5 in most lines',
  ],
  strategicIdeas: [
    'Keeping a pawn in the center after an exchange on d5',
    'In the Classical lines the bishop is traded off and Black gets a solid position without weaknesses',
    'In the Advance Variation ...c5 attacks the base of White\'s pawn chain',
  ],
  categories: [
    { id: 'fundamentals', icon: 'book', tone: 'sky', name: 'Fundamentals', description: 'How the Caro-Kann arises and why Black plays ...c6 and ...d5.' },
    { id: 'classical', icon: 'landmark', tone: 'amber', name: 'Classical lines', description: 'Black takes on e4 and develops the bishop to f5 against 3.Nc3 or 3.Nd2.' },
    { id: 'advance', icon: 'pawn', tone: 'green', name: 'Advance Variation', description: 'White pushes 3.e5 and Black fights the pawn chain with ...c5.' },
    { id: 'exchange', icon: 'rook', tone: 'violet', name: 'Exchange lines', description: 'White takes on d5: the quiet Exchange Variation and the Panov Attack with 4.c4.' },
    { id: 'other', icon: 'compass', tone: 'orange', name: 'Other White systems', description: 'White avoids 2.d4 or supports e4 with f3: the Two Knights Attack, the Maróczy Variation and the Accelerated Panov.' },
  ],
  sources: [
    {
      id: 'lichess-chess-openings',
      title: 'lichess-org/chess-openings',
      url: 'https://github.com/lichess-org/chess-openings',
      license: 'CC0-1.0',
      usage: 'Opening names and ECO codes (commit 48a8c0e733facfdc9a3723fe882e51ec28014074).',
    },
    {
      id: 'lichess-masters',
      title: 'Lichess masters database (opening explorer)',
      url: 'https://lichess.org/analysis#explorer',
      usage: 'Choosing the moves of each line: the most played master moves at each position. No statistics are shown.',
    },
    {
      id: 'wikipedia-caro-kann',
      title: 'Wikipedia: Caro–Kann Defence',
      url: 'https://en.wikipedia.org/wiki/Caro%E2%80%93Kann_Defence',
      license: 'CC BY-SA 4.0',
      usage: 'Cross-checking names, move orders and historical facts. No text is copied.',
    },
    {
      id: 'stockfish-19',
      title: 'Stockfish 19 (local analysis)',
      url: 'https://stockfishchess.org',
      license: 'GPL-3.0',
      usage: 'Engine checks of the positions at the end of the lines, recorded in engine-checks.json.',
    },
  ],
  dataVersion: '0.4.0',
  variations: [caroFundamentals, caroClassical, caroAdvance, caroVanDerWiel, caroTal, caroBayonet, caroExchange, caroPanov, caroTwoKnights, caroMaroczy, caroAcceleratedPanov],
}
