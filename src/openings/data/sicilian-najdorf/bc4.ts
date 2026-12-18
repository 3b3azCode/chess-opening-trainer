import type { VariationDefinition } from '../../opening.types.ts'

const NJ = '1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6'

/**
 * Module E: 6.Bc4. The bishop aims at e6 and f7; White often attacks with Qf3 and Qg3. Black blunts
 * the bishop with ...e6 and expands on the queenside with ...b5.
 */
export const najdorfBc4: VariationDefinition = {
  id: 'najdorf.bc4',
  parentId: null,
  name: '6.Bc4',
  eco: 'B90',
  classificationName: 'Sicilian Defense: Najdorf Variation, Lipnitsky Attack',
  category: 'bc4',
  track: 'main',
  startMoves: `${NJ} 6.Bc4`,
  description:
    'White develops the bishop to c4, aiming at e6 and f7, and often brings the queen to f3 and g3 against Black\'s king. Black blocks the bishop with ...e6, gains space with ...b5 and keeps an eye on e5.',
  difficulty: 'advanced',
  styles: ['aggressive', 'tactical'],
  strategicThemes: ['Blunting a bishop with a pawn', 'Queenside expansion'],
  tacticalThemes: ['Pressure on g7', 'The long diagonal towards a8'],
  lines: [
    {
      id: 'nj.bc4.main',
      name: 'Main line: 7.Bb3 b5 8.O-O Be7 9.Qf3',
      kind: 'principal',
      moves: `${NJ} 6.Bc4 e6 7.Bb3 b5 8.O-O Be7 9.Qf3 Qc7 10.Qg3 O-O 11.Bh6 Ne8`,
      notes: {
        '6.Bc4': {
          text: 'The bishop takes the a2-g8 diagonal, aiming at e6 and f7. White hopes for sacrifices on e6 or d5 later.',
          arrows: ['c4f7'],
        },
        '6...e6': {
          text: 'The pawn blocks the bishop\'s diagonal and controls d5. The bishop now hits a wall on e6.',
          arrows: ['e6d5'],
          motifs: ['Blunting a bishop with a pawn'],
        },
        '7.Bb3': {
          text: 'The bishop steps back before Black can hit it with ...b5 or ...d5, and keeps the same diagonal.',
        },
        '7...b5': {
          text: 'Black gains space on the queenside and prepares ...Bb7 against e4 and ...b4 against the c3 knight.',
          arrows: ['b5b4', 'c8b7'],
        },
        '8.O-O': {
          text: 'White castles.',
        },
        '8...Be7': {
          text: 'The bishop develops and Black prepares to castle.',
        },
        '9.Qf3': {
          text: 'The queen heads for g3 to attack g7. It also supports e5, which would open the long diagonal towards the rook on a8.',
          arrows: ['f3g3', 'e4e5'],
        },
        '9...Qc7': {
          text: 'The queen controls e5, so White cannot open the long diagonal with e5.',
          squares: ['e5'],
        },
        '10.Qg3': {
          text: 'The queen attacks g7.',
          arrows: ['g3g7:red'],
          motifs: ['Pressure on g7'],
        },
        '10...O-O': {
          text: 'Black castles, and the king now protects g7.',
        },
        '11.Bh6': {
          text: 'The bishop adds a second attacker on g7: White threatens Bxg7.',
          arrows: ['h6g7:red'],
        },
        '11...Ne8': {
          text: 'The knight drops back to e8 to guard g7. It looks passive, but the attack stops here and Black\'s queenside pawns are ready to advance.',
          plan: 'Continue with ...Bb7, ...Nd7 and ...b4 when the time is right.',
          arrows: ['e8g7'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'g7 holds',
        summary: 'White\'s pieces aim at g7, but Black has defended it. Black has the queenside majority and the plan ...b4 and ...Bb7.',
      },
      engineChecks: [{ label: '11...Ne8', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'nj.bc4.bg5',
      name: '8.Bg5: pressure on f6',
      kind: 'opponent-branch',
      moves: `${NJ} 6.Bc4 e6 7.Bb3 b5 8.Bg5 Be7 9.Qf3 Qc7`,
      notes: {
        '8.Bg5': {
          text: 'White develops the bishop with pressure on the f6 knight before castling.',
          arrows: ['g5f6:red'],
        },
        '8...Be7': {
          text: 'The bishop develops and guards f6.',
        },
        '9.Qf3': {
          text: 'The queen adds pressure on f6 and supports e5 against the rook on a8.',
          arrows: ['f3f6:red'],
        },
        '9...Qc7': {
          text: 'As in the main line, the queen controls e5, and the long diagonal stays closed.',
          squares: ['e5'],
          plan: 'Develop with ...Nbd7 and ...Bb7, then castle.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'e5 is under control',
        summary: 'Black has stopped White\'s e5 break and can finish development safely.',
      },
      sources: ['lichess-masters'],
    },
    {
      id: 'nj.bc4.castle',
      name: '7.O-O: castling first',
      kind: 'opponent-branch',
      moves: `${NJ} 6.Bc4 e6 7.O-O b5 8.Bb3 Be7`,
      notes: {
        '7.O-O': {
          text: 'White castles before retreating the bishop.',
        },
        '7...b5': {
          text: 'Black gains space with tempo: the c4-bishop is attacked.',
          arrows: ['b5c4:red'],
        },
        '8.Bb3': {
          text: 'The bishop retreats to b3. The position is now exactly the main line after 8.O-O, so Black answers 8...Be7 as there.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Back into the main line',
        summary: 'The moves came in a different order, but the position is the main line. It continues with 9.Qf3 Qc7.',
        transposesTo: 'najdorf.bc4',
      },
      sources: ['lichess-masters'],
    },
  ],
}
