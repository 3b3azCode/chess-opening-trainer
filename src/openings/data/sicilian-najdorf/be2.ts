import type { VariationDefinition } from '../../opening.types.ts'

const NJ = '1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6'

/** Module D: 6.Be2, the quiet Opocensky Variation. Both sides castle short and fight for d5. */
export const najdorfBe2: VariationDefinition = {
  id: 'najdorf.be2',
  parentId: null,
  name: 'Opocensky Variation: 6.Be2',
  eco: 'B92',
  classificationName: 'Sicilian Defense: Najdorf Variation, Opocensky Variation',
  category: 'quiet',
  track: 'main',
  startMoves: `${NJ} 6.Be2`,
  description:
    'A quiet system: White develops the bishop to e2 and castles short. Black answers ...e5 and ...Be6 and fights for the d5 square in a calm, positional game.',
  difficulty: 'intermediate',
  styles: ['positional', 'classical'],
  strategicThemes: ['The fight for the d5 square', 'Both kings on the same side'],
  tacticalThemes: ['Kicking a knight with a pawn'],
  lines: [
    {
      id: 'nj.be2.main',
      name: 'Main line: 6...e5 7.Nb3 Be7 8.O-O O-O',
      kind: 'principal',
      moves: `${NJ} 6.Be2 e5 7.Nb3 Be7 8.O-O O-O 9.Be3 Be6 10.Qd2 Nbd7`,
      notes: {
        '6.Be2': {
          text: 'The Opocensky Variation. White develops quietly and prepares to castle short. There is no early pawn storm, so the game is more positional.',
        },
        '6...e5': {
          text: 'As against 6.Be3, Black gains time by attacking the d4 knight and takes space. The d5 square becomes the key point of the position.',
          arrows: ['e5d4:red'],
          squares: ['d5'],
          motifs: ['Kicking a knight with a pawn'],
        },
        '7.Nb3': {
          text: 'The knight retreats to b3.',
        },
        '7...Be7': {
          text: 'The bishop develops and prepares castling. Black keeps ...Be6 for the next move.',
        },
        '8.O-O': {
          text: 'White castles short. Both kings will be on the same side, so the fight is about squares rather than attacks.',
        },
        '8...O-O': {
          text: 'Black castles too.',
        },
        '9.Be3': {
          text: 'The bishop develops and covers the c5 and b6 squares.',
        },
        '9...Be6': {
          text: 'The bishop controls d5, the most important square for both sides.',
          arrows: ['e6d5'],
          squares: ['d5'],
        },
        '10.Qd2': {
          text: 'The queen connects the rooks. White can continue with a4 or Rfd1.',
        },
        '10...Nbd7': {
          text: 'The last knight develops. It can go to b6 to add another guard to d5.',
          plan: 'Continue with ...Rc8 and prepare ...d5 or ...b5 when the pieces are ready.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'The d5 square is held',
        summary: 'Black has developed every piece and controls d5. If Black ever plays ...d5 safely, the d6 weakness disappears and Black is fully equal.',
      },
      engineChecks: [{ label: '10...Nbd7', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'nj.be2.be3',
      name: '8.Be3: another move order',
      kind: 'opponent-branch',
      moves: `${NJ} 6.Be2 e5 7.Nb3 Be7 8.Be3 Be6 9.O-O O-O`,
      notes: {
        '8.Be3': {
          text: 'White develops the bishop before castling.',
        },
        '8...Be6': {
          text: 'Black puts the bishop on e6 at once to control d5.',
          squares: ['d5'],
        },
        '9.O-O': {
          text: 'White castles.',
        },
        '9...O-O': {
          text: 'Black castles. The position is exactly the main line after 9...Be6.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Back into the main line',
        summary: 'The moves came in a different order, but the position is the main line. It continues with 10.Qd2 Nbd7.',
        transposesTo: 'najdorf.be2',
      },
      sources: ['lichess-masters'],
    },
  ],
}
