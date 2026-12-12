import type { OpeningDefinition } from '../../opening.types.ts'
import { blackburneShilling } from './blackburne-shilling.ts'
import { evansGambit } from './evans-gambit.ts'
import { friedLiver } from './fried-liver.ts'
import { fundamentals } from './fundamentals.ts'
import { giuocoPianissimo } from './giuoco-pianissimo.ts'
import { giuocoPiano, giuocoPianoClassical } from './giuoco-piano.ts'
import { hungarianDefense } from './hungarian-defense.ts'
import { antiFriedLiver, parisDefense, rousseauGambit } from './other-responses.ts'
import { twoKnights, twoKnightsKnightAttack, twoKnightsQuiet } from './two-knights.ts'

const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const wiki = (id: string, title: string) => ({
  id,
  title: `Wikipedia: ${title}`,
  url: `https://en.wikipedia.org/wiki/${title.replace(/ /g, '_')}`,
  license: 'CC BY-SA 4.0',
  usage: 'Cross-checking names, move orders and historical facts. No text is copied.',
})

/** The Italian Game repertoire for White (1.e4 e5 2.Nf3 Nc6 3.Bc4). */
export const italianGame: OpeningDefinition = {
  id: 'italian-game',
  name: 'Italian Game',
  flag: 'it',
  description:
    'A classical 1.e4 opening. White develops the bishop to c4, aiming at f7, and prepares c3 and d4 or a slow build-up with d3. It teaches central control, quick development and king safety, and contains both quiet strategic systems and sharp gambits.',
  startFen: STANDARD_FEN,
  rootMoves: '1.e4 e5 2.Nf3 Nc6 3.Bc4',
  trainingSide: 'w',
  eco: ['C50', 'C51', 'C52', 'C53', 'C54', 'C55', 'C57', 'C58', 'C59'],
  difficulty: 'beginner',
  styles: ['classical', 'positional', 'aggressive'],
  objectives: [
    'Develop quickly and castle early',
    'Control the center with e4, then prepare d4 with c3',
    'Use the c4-bishop against f7 and the a2-g8 diagonal',
    'Recognize Black\'s main replies and the traps in each of them',
  ],
  strategicIdeas: [
    'The c3-d4 plan builds an ideal pawn center',
    'The slow d3 setup (Giuoco Pianissimo) keeps tension and prepares a kingside build-up with Re1, Nbd2-f1-g3',
    'Gambits (Evans) trade material for time and open lines',
    'Against passive replies (3...Be7, 3...d6), take the center at once with d4',
  ],
  categories: [
    { id: 'fundamentals', icon: 'book', tone: 'sky', name: 'Fundamentals', description: 'How the Italian Game arises and the early deviations on moves 2 and 3.' },
    { id: 'positional', icon: 'rook', tone: 'green', name: 'Positional systems', description: 'Quiet set-ups with d3 that keep the tension and build up slowly.' },
    { id: 'classical', icon: 'landmark', tone: 'amber', name: 'Classical center', description: 'Giuoco Piano lines where White builds the c3-d4 center.' },
    { id: 'aggressive', icon: 'knight', tone: 'red', name: 'Aggressive lines', description: 'Direct attacks on f7, starting with 4.Ng5 against the Two Knights.' },
    { id: 'gambits', icon: 'pawn', tone: 'orange', name: 'Gambits', description: 'Lines where White gives material for development and attack.' },
    { id: 'alternative-defenses', icon: 'compass', tone: 'violet', name: 'Other Black replies', description: 'Less common third moves for Black and how to meet them.' },
  ],
  sources: [
    {
      id: 'lichess-chess-openings',
      title: 'lichess-org/chess-openings',
      url: 'https://github.com/lichess-org/chess-openings',
      license: 'CC0-1.0',
      usage: 'Opening names and ECO codes (commit 48a8c0e733facfdc9a3723fe882e51ec28014074).',
    },
    wiki('wikipedia-italian-game', 'Italian Game'),
    wiki('wikipedia-giuoco-piano', 'Giuoco Piano'),
    wiki('wikipedia-two-knights', 'Two Knights Defense'),
    wiki('wikipedia-fried-liver', 'Fried Liver Attack'),
    wiki('wikipedia-evans-gambit', 'Evans Gambit'),
    wiki('wikipedia-hungarian-defense', 'Hungarian Defense'),
    wiki('wikipedia-blackburne-shilling', 'Blackburne Shilling Gambit'),
    wiki('wikipedia-rousseau-gambit', 'Rousseau Gambit'),
    wiki('wikipedia-paris-defense', 'Semi-Italian Opening'),
    {
      id: 'stockfish-19',
      title: 'Stockfish 19 (local analysis)',
      url: 'https://stockfishchess.org',
      license: 'GPL-3.0',
      usage: 'Engine checks of tactical claims, recorded in engine-checks.json.',
    },
  ],
  dataVersion: '1.0.0',
  variations: [
    fundamentals,
    giuocoPiano,
    giuocoPianoClassical,
    giuocoPianissimo,
    evansGambit,
    twoKnights,
    twoKnightsQuiet,
    twoKnightsKnightAttack,
    friedLiver,
    hungarianDefense,
    blackburneShilling,
    parisDefense,
    rousseauGambit,
    antiFriedLiver,
  ],
}
