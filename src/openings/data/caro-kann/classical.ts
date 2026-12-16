import type { VariationDefinition } from '../../opening.types.ts'

const CL = '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5'

/** Module B: the Classical Variation, 4...Bf5 against 3.Nc3 or 3.Nd2. */
export const caroClassical: VariationDefinition = {
  id: 'caro.classical',
  parentId: null,
  name: 'Classical Variation',
  eco: 'B18',
  classificationName: 'Caro-Kann Defense: Classical Variation',
  category: 'classical',
  track: 'main',
  startMoves: CL,
  alternativeStarts: ['1.e4 c6 2.d4 d5 3.Nd2 dxe4 4.Nxe4 Bf5'],
  description:
    'Black gives up the d5 pawn for the e4 pawn and develops the light-squared bishop with tempo. White chases it with the knight and the h-pawn; Black answers calmly, trades the bishop and gets a solid position with no weaknesses.',
  difficulty: 'beginner',
  styles: ['solid', 'classical'],
  strategicThemes: ['Developing the c8-bishop before ...e6', 'Giving the bishop an escape square with ...h6', 'Trading the light-squared bishops', 'Solid development and castling'],
  tacticalThemes: ['The h4-h5 threat against the g6-bishop', 'Stopping Ne5 with ...Nd7'],
  lines: [
    {
      id: 'ck.classical.main',
      name: 'Main line: 6.h4 h6 7.Nf3 Nd7 8.h5',
      kind: 'principal',
      moves: `${CL} 5.Ng3 Bg6 6.h4 h6 7.Nf3 Nd7 8.h5 Bh7 9.Bd3 Bxd3 10.Qxd3 e6 11.Bd2 Ngf6 12.O-O-O Be7 13.Kb1 O-O`,
      notes: {
        '3.Nc3': {
          text: 'White defends e4 with a developing move.',
        },
        '3...dxe4': {
          text: 'Black releases the tension and takes on e4. Black gives up the pawn in the center, but in return the c8-bishop gets an open road to f5.',
        },
        '4.Nxe4': {
          text: 'The knight recaptures and stands in the center.',
        },
        '4...Bf5': {
          text: 'The Classical move. The bishop develops before ...e6 closes its diagonal, and it attacks the e4 knight, so White has to spend a move on it.',
          plan: 'Keep the bishop active, then develop with ...Nd7, ...Ngf6 and ...e6.',
          arrows: ['f5e4:red'],
          motifs: ['Developing with tempo'],
        },
        '5.Ng3': {
          text: 'The knight retreats and attacks the bishop in turn.',
          threat: 'Nxf5, taking the bishop.',
          arrows: ['g3f5:red'],
        },
        '5...Bg6': {
          text: 'The bishop stays on the same diagonal. If White ever takes it with a knight or bishop, Black recaptures with the h-pawn and the h-file opens for the h8-rook.',
        },
        '6.h4': {
          text: 'White threatens h4-h5. With the h7 pawn still on h7, the g6-bishop would then have no safe square left.',
          threat: 'h5, trapping the bishop on g6.',
          arrows: ['h4h5:red'],
          squares: ['g6:red'],
          motifs: ['Trapping a piece'],
        },
        '6...h6': {
          text: 'The key answer: the h-pawn moves so that h7 becomes a retreat square for the bishop.',
          warning: 'Ignoring the threat is a real mistake here: after h5 the bishop has nowhere to go.',
          squares: ['h7'],
        },
        '7.Nf3': {
          text: 'White develops and eyes e5, a good square for the knight that would hit the g6-bishop.',
          arrows: ['f3e5'],
        },
        '7...Nd7': {
          text: 'The knight covers e5 so that White\'s knight cannot jump there. It also leaves f6 free for the other knight.',
          arrows: ['d7e5'],
          motifs: ['Prophylaxis'],
        },
        '8.h5': {
          text: 'White gains space on the kingside and forces the bishop back.',
        },
        '8...Bh7': {
          text: 'The bishop uses the square Black prepared with ...h6.',
        },
        '9.Bd3': {
          text: 'White offers to trade the light-squared bishops.',
        },
        '9...Bxd3': {
          text: 'Black accepts. White\'s bishop was aimed at Black\'s kingside, and after the trade Black has no passive pieces left.',
          motifs: ['Exchanging pieces'],
        },
        '10.Qxd3': {
          text: 'The queen recaptures and takes the long diagonal toward Black\'s kingside.',
        },
        '10...e6': {
          text: 'With the light-squared bishop gone, ...e6 has no drawback. The pawns on c6 and e6 form a compact structure that is hard to attack.',
          plan: 'Develop with ...Ngf6 and ...Be7, then castle.',
        },
        '11.Bd2': {
          text: 'White develops the last minor piece and prepares long castling.',
        },
        '11...Ngf6': {
          text: 'The knight develops to its best square and guards the kingside.',
        },
        '12.O-O-O': {
          text: 'White castles long. The kings may end up on opposite wings.',
        },
        '12...Be7': {
          text: 'A modest but safe square for the bishop. Black is one move away from castling.',
        },
        '13.Kb1': {
          text: 'White tucks the king into the corner, away from the c-file and the a2-g8 diagonal.',
        },
        '13...O-O': {
          text: 'Black castles. Development is complete and the position has no weak squares.',
          plan: 'Prepare ...c5 or ...Qc7 with ...c5 to challenge White\'s d4 pawn.',
          arrows: ['c6c5'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'A solid Classical position',
        summary:
          'Black has developed every piece, traded the light-squared bishops and castled. The structure is compact and has no targets; the plan is the ...c5 break against d4.',
      },
      engineChecks: [{ label: '13...O-O', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters', 'wikipedia-caro-kann'],
    },
    {
      id: 'ck.classical.h5-first',
      name: '7.h5 Bh7 8.Nf3: another move order',
      kind: 'opponent-branch',
      moves: `${CL} 5.Ng3 Bg6 6.h4 h6 7.h5 Bh7 8.Nf3 Nd7`,
      notes: {
        '7.h5': {
          text: 'White pushes the pawn at once instead of playing 7.Nf3 first.',
        },
        '7...Bh7': {
          text: 'The bishop retreats to the square prepared by ...h6.',
        },
        '8.Nf3': {
          text: 'The knight develops toward e5.',
          arrows: ['f3e5'],
        },
        '8...Nd7': {
          text: 'The same answer as in the main line: the knight controls e5. The position is now exactly the main line after 8...Bh7.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Back into the main line',
        summary: 'The moves came in a different order, but the position is the main line. It continues with 9.Bd3 Bxd3 10.Qxd3 e6.',
        transposesTo: 'caro.classical',
      },
      sources: ['lichess-masters'],
    },
    {
      id: 'ck.classical.nf3',
      name: '6.Nf3: White skips h4',
      kind: 'opponent-branch',
      moves: `${CL} 5.Ng3 Bg6 6.Nf3 Nd7 7.Bd3 e6 8.O-O Ngf6 9.Re1 Be7`,
      notes: {
        '6.Nf3': {
          text: 'White develops quietly and does not chase the bishop with the h-pawn.',
        },
        '6...Nd7': {
          text: 'As in the main line, the knight controls e5 so that White\'s knight cannot attack the bishop from there.',
          arrows: ['d7e5'],
        },
        '7.Bd3': {
          text: 'White offers the bishop trade without the h-pawn on h5.',
        },
        '7...e6': {
          text: 'Black does not need to take. If White takes on g6, Black recaptures with the h-pawn and the h-file opens for the h8-rook.',
          arrows: ['h8h1'],
          motifs: ['Open file for the rook'],
        },
        '8.O-O': {
          text: 'White castles short.',
        },
        '8...Ngf6': {
          text: 'Normal development: the knight defends the kingside and prepares castling.',
        },
        '9.Re1': {
          text: 'The rook supports a later d4-d5 or e-file play.',
        },
        '9...Be7': {
          text: 'Black finishes development and is ready to castle.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Calm development',
        summary: 'Without h4-h5, the bishop stays on g6. Black castles next and plays for ...c5 as in the main line.',
      },
      engineChecks: [{ label: '9...Be7', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
    {
      id: 'ck.classical.nc5',
      name: '5.Nc5: the knight attacks b7',
      kind: 'opponent-branch',
      moves: `${CL} 5.Nc5 b6 6.Nb3 e6 7.Nf3 Bd6`,
      notes: {
        '5.Nc5': {
          text: 'Instead of retreating, the knight jumps to c5 and attacks the b7 pawn.',
          threat: 'Nxb7, winning a pawn.',
          arrows: ['c5b7:red'],
        },
        '5...b6': {
          text: 'The pawn attacks the knight and moves out of danger at the same time.',
          arrows: ['b6c5:red'],
        },
        '6.Nb3': {
          text: 'The knight retreats. It is far from the center on b3.',
        },
        '6...e6': {
          text: 'The bishop is already on f5, so ...e6 costs nothing.',
        },
        '7.Nf3': {
          text: 'White develops the other knight.',
        },
        '7...Bd6': {
          text: 'An active square for the bishop; Black is ready for ...Nf6 and castling.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Black develops freely',
        summary: 'White\'s knight went to b3 in two moves, and Black develops easily: ...Nf6 and castling come next.',
      },
      engineChecks: [{ label: '7...Bd6', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}
