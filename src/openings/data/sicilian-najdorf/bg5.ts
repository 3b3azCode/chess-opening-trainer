import type { VariationDefinition } from '../../opening.types.ts'

const NJ = '1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6'

/**
 * Module C: 6.Bg5, the classical attack. White plans f4, Qf3 or Qd2 and long castling. The main
 * answer is the Poisoned Pawn, 7...Qb6; the alternative is the classical 7...Be7.
 */
export const najdorfBg5: VariationDefinition = {
  id: 'najdorf.bg5',
  parentId: null,
  name: '6.Bg5 and the Poisoned Pawn',
  eco: 'B94',
  classificationName: 'Sicilian Defense: Najdorf Variation',
  category: 'bg5',
  track: 'main',
  startMoves: `${NJ} 6.Bg5`,
  description:
    'White develops the bishop to g5 and prepares f4, the queen move and long castling, with ideas of e5 against the f6 knight. Black answers 6...e6 and, after 7.f4, either attacks b2 with the queen (the Poisoned Pawn) or develops calmly with 7...Be7.',
  difficulty: 'advanced',
  styles: ['aggressive', 'tactical'],
  strategicThemes: ['Material against development', 'Opposite-side castling'],
  tacticalThemes: ['A poisoned pawn', 'Pawn breaks against a knight'],
  lines: [
    {
      id: 'nj.bg5.main',
      name: 'Main line: the Poisoned Pawn, 7...Qb6 8.Qd2 Qxb2',
      kind: 'principal',
      moves: `${NJ} 6.Bg5 e6 7.f4 Qb6 8.Qd2 Qxb2 9.Rb1 Qa3`,
      notes: {
        '6.Bg5': {
          text: 'The classical attack. The bishop puts pressure on the f6 knight, which guards d5 and e4. White plans f4, a queen move and long castling, then e5 or f5.',
          arrows: ['g5f6:red'],
        },
        '6...e6': {
          text: 'The pawn controls d5 and f5 and opens the f8-bishop. If White ever takes on f6, Black can recapture without weakening the center.',
          squares: ['d5'],
        },
        '7.f4': {
          text: 'White prepares e5 to drive the f6 knight away, and later f5 to attack the e6 pawn.',
          arrows: ['f4f5', 'e4e5'],
        },
        '7...Qb6': {
          text: 'The Poisoned Pawn Variation. The queen attacks b2 and puts pressure on the d4 knight, so White must defend b2 or sacrifice it.',
          arrows: ['b6b2:red', 'b6d4'],
          motifs: ['A poisoned pawn'],
        },
        '8.Qd2': {
          text: 'White offers the b2 pawn and keeps developing. In return White hopes to use the lead in development while Black\'s queen is away.',
        },
        '8...Qxb2': {
          text: 'Black takes the pawn. The queen is far from home, but the material is real and White must now prove the attack.',
          warning: 'Black must know the moves: one slow queen move and the queen can be trapped.',
          motifs: ['Material against development'],
        },
        '9.Rb1': {
          text: 'The rook chases the queen and takes the open b-file.',
          arrows: ['b1b7'],
        },
        '9...Qa3': {
          text: 'The queen steps to a3, out of the rook\'s reach, where it still guards the dark squares on the queenside.',
          plan: 'Black is a pawn up. Finish development with ...Nbd7 and ...Be7, and meet e5 or f5 with care.',
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'A pawn up, behind in development',
        summary:
          'Black has won a pawn, but White is ahead in development and will try to open lines with e5 or f5. This is one of the sharpest lines in chess: both sides must know the next moves.',
      },
      engineChecks: [{ label: '9...Qa3', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'nj.bg5.nb3',
      name: '8.Nb3: White keeps the pawn',
      kind: 'opponent-branch',
      moves: `${NJ} 6.Bg5 e6 7.f4 Qb6 8.Nb3 Be7 9.Qf3 Nbd7`,
      notes: {
        '8.Nb3': {
          text: 'The knight retreats and stands in front of the b2 pawn, so the queen can no longer take it.',
          squares: ['b2'],
        },
        '8...Be7': {
          text: 'Black develops the bishop and prepares to castle.',
        },
        '9.Qf3': {
          text: 'The queen supports e5 and prepares long castling.',
          arrows: ['f3f6:red'],
        },
        '9...Nbd7': {
          text: 'The knight develops and supports the f6 knight. Black has a sound position with an active queen on b6.',
          plan: 'Continue with ...Qc7 and ...b5, and castle when it is safe.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Sound development',
        summary: 'White avoided the pawn sacrifice. Black has developed without problems and keeps queenside play with ...b5.',
      },
      sources: ['lichess-masters'],
    },
    {
      id: 'nj.bg5.be7',
      name: 'Alternative: 7...Be7, the classical set-up',
      kind: 'alternative',
      moves: `${NJ} 6.Bg5 e6 7.f4 Be7 8.Qf3 Qc7 9.O-O-O Nbd7 10.g4 b5 11.Bxf6 Nxf6`,
      notes: {
        '7...Be7': {
          text: 'A calmer choice. The bishop develops and guards the f6 knight, and Black keeps the queen at home.',
        },
        '8.Qf3': {
          text: 'The queen supports e5 and g4 and prepares long castling.',
        },
        '8...Qc7': {
          text: 'The queen controls e5 and the c-file, where Black\'s counterplay will come.',
          arrows: ['c7c3'],
        },
        '9.O-O-O': {
          text: 'White castles long and puts the rook against the d6 pawn.',
          arrows: ['d1d6:red'],
        },
        '9...Nbd7': {
          text: 'The knight develops, supports f6 and prepares ...b5.',
        },
        '10.g4': {
          text: 'White starts the pawn storm. The next move g5 would drive the f6 knight away.',
          arrows: ['g4g5'],
        },
        '10...b5': {
          text: 'Black counterattacks at once. The pawn heads for b4 to chase the c3 knight.',
          arrows: ['b5b4'],
          motifs: ['Racing attacks'],
        },
        '11.Bxf6': {
          text: 'White gives up the bishop for the knight, so that after the recapture g5 can chase the f6 piece again.',
        },
        '11...Nxf6': {
          text: 'Black recaptures with the knight and keeps a healthy pawn structure.',
          plan: 'After g5 the knight goes to d7; Black continues with ...b4 and ...Bb7 against e4.',
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'A race on opposite wings',
        summary: 'White will play g5, Black will push ...b4. Both kings are in danger, and the side that opens lines first usually wins.',
      },
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
  ],
}
