import type { OpeningDefinition } from '../../opening.types.ts'
import { najdorfBc4 } from './bc4.ts'
import { najdorfBe2 } from './be2.ts'
import { najdorfBg5 } from './bg5.ts'
import { najdorfEnglishAttack } from './english-attack.ts'
import { najdorfFundamentals } from './fundamentals.ts'

const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/**
 * The Sicilian Najdorf repertoire for Black (1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6).
 * Move choices follow the most played master moves in the Lichess masters database;
 * names and ECO codes come from the lichess chess-openings dataset.
 */
export const sicilianNajdorf: OpeningDefinition = {
  id: 'sicilian-najdorf',
  name: 'Sicilian Defense: Najdorf Variation',
  description:
    'A fighting answer to 1.e4. Black trades the c-pawn for White\'s d-pawn, gets two central pawns against one, and keeps the position flexible with 5...a6. The games are sharp and unbalanced: White often attacks the king while Black counterattacks on the queenside and fights for the d5 square.',
  startFen: STANDARD_FEN,
  rootMoves: '1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6',
  trainingSide: 'b',
  eco: ['B87', 'B90', 'B92', 'B94', 'B95', 'B96', 'B97', 'B98', 'B99'],
  difficulty: 'advanced',
  styles: ['aggressive', 'tactical'],
  objectives: [
    'Know why each move of the Open Sicilian is played, up to the Najdorf move 5...a6',
    'Answer the English Attack with ...e5 and ...Be6 and keep control of d5',
    'Choose between stopping g4 with ...h5 and racing on the queenside',
  ],
  strategicIdeas: [
    'Two central pawns against one after ...cxd4',
    'The d5 square: Black must control it after ...e5',
    'With kings on opposite sides, speed matters more than material',
  ],
  categories: [
    { id: 'fundamentals', icon: 'book', tone: 'sky', name: 'Fundamentals', description: 'How the Najdorf arises and why Black plays each move up to 5...a6.' },
    { id: 'english', icon: 'pawn', tone: 'red', name: 'English Attack', description: 'White plays 6.Be3, f3, Qd2 and castles long; Black answers with ...e5 and fights for d5.' },
    { id: 'bg5', icon: 'knight', tone: 'orange', name: '6.Bg5', description: 'The classical attack with 6.Bg5 and 7.f4: the Poisoned Pawn and the quieter 7...Be7.' },
    { id: 'quiet', icon: 'landmark', tone: 'green', name: 'Quiet systems', description: 'White develops calmly with 6.Be2 and castles short; the game turns on the d5 square.' },
    { id: 'bc4', icon: 'rook', tone: 'violet', name: '6.Bc4', description: 'The bishop aims at e6 and f7; Black blocks it with ...e6 and expands with ...b5.' },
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
      id: 'wikipedia-sicilian',
      title: 'Wikipedia: Sicilian Defence',
      url: 'https://en.wikipedia.org/wiki/Sicilian_Defence',
      license: 'CC BY-SA 4.0',
      usage: 'Cross-checking names and move orders. No text is copied.',
    },
    {
      id: 'stockfish-19',
      title: 'Stockfish 19 (local analysis)',
      url: 'https://stockfishchess.org',
      license: 'GPL-3.0',
      usage: 'Engine checks of the positions at the end of the lines, recorded in engine-checks.json.',
    },
  ],
  dataVersion: '0.2.0',
  variations: [najdorfFundamentals, najdorfEnglishAttack, najdorfBg5, najdorfBe2, najdorfBc4],
}
