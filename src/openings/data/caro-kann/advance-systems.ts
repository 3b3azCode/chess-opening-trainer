import type { VariationDefinition } from '../../opening.types.ts'

const AV = '1.e4 c6 2.d4 d5 3.e5 Bf5'

/** Module F: 4.Nc3 and g4, White chases the bishop with the kingside pawns. */
export const caroVanDerWiel: VariationDefinition = {
  id: 'caro.advance.van-der-wiel',
  parentId: 'caro.advance',
  name: 'Van der Wiel Attack',
  eco: 'B12',
  classificationName: 'Caro-Kann Defense: Advance Variation, Van der Wiel Attack',
  category: 'advance',
  track: 'main',
  startMoves: `${AV} 4.Nc3`,
  description:
    'White develops the knight and chases the bishop with g4, Nge2-f4 and h4. Black answers the wing attack the classical way: with ...c5 in the center, and accepts losing the h-pawn for fast development.',
  difficulty: 'advanced',
  styles: ['tactical', 'aggressive'],
  strategicThemes: ['Answering a wing attack in the center', 'Activity for a pawn'],
  tacticalThemes: ['The h4-h5 threat against the g6-bishop', 'Pin on the c6 knight'],
  lines: [
    {
      id: 'ck.vdw.main',
      name: 'Main line: 5.g4 Bg6 6.Nge2 c5 7.h4 h5',
      kind: 'principal',
      moves: `${AV} 4.Nc3 e6 5.g4 Bg6 6.Nge2 c5 7.h4 h5 8.Nf4 Bh7 9.Nxh5 Nc6 10.dxc5 Bxc5 11.Bb5 Qc7`,
      notes: {
        '4.Nc3': {
          text: 'White develops the knight and prepares to chase the bishop with the g-pawn.',
        },
        '4...e6': {
          text: 'The usual move: it supports d5 and opens the f8-bishop.',
        },
        '5.g4': {
          text: 'The pawn attacks the bishop.',
          arrows: ['g4f5:red'],
        },
        '5...Bg6': {
          text: 'The bishop retreats and stays on the b1-h7 diagonal.',
        },
        '6.Nge2': {
          text: 'The knight is heading for f4, where it will attack the bishop again.',
          arrows: ['e2f4'],
        },
        '6...c5': {
          text: 'The classical answer to an attack on the wing: strike in the center. Black attacks d4, the base of White\'s chain.',
          arrows: ['c5d4:red'],
          motifs: ['Counterattacking the center'],
        },
        '7.h4': {
          text: 'With the h7 pawn still at home, h4-h5 would leave the g6-bishop without a square.',
          threat: 'h5, trapping the bishop.',
          arrows: ['h4h5:red'],
          squares: ['g6:red'],
        },
        '7...h5': {
          text: 'Black stops h5 at once. The h5 pawn may be lost, but h7 is now free for the bishop.',
          squares: ['h7'],
        },
        '8.Nf4': {
          text: 'The knight attacks the bishop and the h5 pawn.',
          arrows: ['f4g6:red', 'f4h5:red'],
        },
        '8...Bh7': {
          text: 'The bishop retreats to the square Black prepared.',
        },
        '9.Nxh5': {
          text: 'White wins the pawn, but the knight on h5 is far from the center.',
        },
        '9...Nc6': {
          text: 'Black develops with pressure on d4 and e5 instead of worrying about the pawn.',
          arrows: ['c6d4:red', 'c6e5:red'],
          motifs: ['Activity for material'],
        },
        '10.dxc5': {
          text: 'White takes on c5.',
        },
        '10...Bxc5': {
          text: 'The bishop recaptures and lands on an active diagonal toward f2.',
          arrows: ['c5f2'],
        },
        '11.Bb5': {
          text: 'The bishop pins the c6 knight, so it cannot take on e5 yet.',
          arrows: ['b5c6:red'],
        },
        '11...Qc7': {
          text: 'The queen defends the c6 knight and adds a second attacker on e5.',
          arrows: ['c7e5:red'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Activity for the pawn',
        summary:
          'Black is a pawn down, but every piece is active and the e5 pawn is under fire, while White\'s knight on h5 is out of play.',
      },
      engineChecks: [{ label: '11...Qc7', claim: 'Black has enough activity for the pawn.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'ck.vdw.be3',
      name: '7.Be3: White defends d4',
      kind: 'opponent-branch',
      moves: `${AV} 4.Nc3 e6 5.g4 Bg6 6.Nge2 c5 7.Be3 Nc6 8.dxc5 Nxe5`,
      notes: {
        '7.Be3': {
          text: 'White defends d4 instead of pushing the h-pawn.',
          arrows: ['e3d4'],
        },
        '7...Nc6': {
          text: 'Black brings another piece against d4 and e5.',
          arrows: ['c6d4:red', 'c6e5:red'],
        },
        '8.dxc5': {
          text: 'White gives up the center to take on c5.',
        },
        '8...Nxe5': {
          text: 'Without the d4 pawn, e5 has no pawn support and falls. The material is level and Black\'s knight stands in the center.',
          squares: ['e5'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'The e5 pawn falls',
        summary: 'Black has won back the pawn and has a knight on e5. Next comes ...Bxc5 to finish development.',
      },
      engineChecks: [{ label: '8...Nxe5', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}

/** Module G: 4.h4, kingside space before development. */
export const caroTal: VariationDefinition = {
  id: 'caro.advance.tal',
  parentId: 'caro.advance',
  name: 'Tal Variation',
  eco: 'B12',
  classificationName: 'Caro-Kann Defense: Advance Variation, Tal Variation',
  category: 'advance',
  track: 'main',
  startMoves: `${AV} 4.h4`,
  description:
    'White pushes the h-pawn to gain space and to make g4 more dangerous. Black stops it with ...h5, trades the light-squared bishops and uses the f5 square that White can no longer cover with pawns.',
  difficulty: 'intermediate',
  styles: ['solid', 'positional'],
  strategicThemes: ['Stopping the h-pawn with ...h5', 'Trading the light-squared bishops', 'The f5 square for a knight'],
  tacticalThemes: ['A check that prepares a queen trade'],
  lines: [
    {
      id: 'ck.tal.main',
      name: 'Main line: 4...h5 5.Bd3 Bxd3 6.Qxd3 Qa5+',
      kind: 'principal',
      moves: `${AV} 4.h4 h5 5.Bd3 Bxd3 6.Qxd3 Qa5+ 7.Nd2 e6 8.Nf3 Nh6`,
      notes: {
        '4.h4': {
          text: 'White gains space on the kingside. With the h-pawn on h4, a later g4 would chase the bishop and h5 could follow.',
          arrows: ['h4h5'],
        },
        '4...h5': {
          text: 'Black stops the h-pawn for good. The g5 square becomes weak, but White cannot easily use it.',
          squares: ['g5:orange'],
        },
        '5.Bd3': {
          text: 'White offers to trade the light-squared bishops.',
        },
        '5...Bxd3': {
          text: 'Black accepts. Without these bishops, White\'s light squares around the king are harder to defend.',
          motifs: ['Exchanging pieces'],
        },
        '6.Qxd3': {
          text: 'The queen recaptures.',
        },
        '6...Qa5+': {
          text: 'A useful check: the queen can go on to a6 and offer a trade of queens, which takes the sting out of White\'s kingside space.',
          arrows: ['a5a6'],
        },
        '7.Nd2': {
          text: 'White blocks the check with a developing move.',
        },
        '7...e6': {
          text: 'Black opens the f8-bishop.',
        },
        '8.Nf3': {
          text: 'White develops the other knight.',
        },
        '8...Nh6': {
          text: 'The knight heads for f5. White\'s light-squared bishop is gone, and g4 to chase it would run into ...hxg4.',
          arrows: ['h6f5'],
          squares: ['f5'],
          motifs: ['Outpost'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'A knight for f5',
        summary: 'The light-squared bishops are traded and Black\'s knight will settle on f5. Black continues with ...c5 against the pawn chain.',
      },
      engineChecks: [{ label: '8...Nh6', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'ck.tal.c4',
      name: '5.c4: White attacks d5',
      kind: 'opponent-branch',
      moves: `${AV} 4.h4 h5 5.c4 e6 6.Nc3 Ne7 7.Nge2 Nd7`,
      notes: {
        '5.c4': {
          text: 'White attacks the d5 pawn instead of trading bishops.',
          arrows: ['c4d5:red'],
        },
        '5...e6': {
          text: 'Black supports d5 with a pawn.',
        },
        '6.Nc3': {
          text: 'More pressure on d5.',
        },
        '6...Ne7': {
          text: 'The knight defends d5 again. The f6 square is covered by the e5 pawn, so e7 is its natural square, and later it can go to f5.',
          arrows: ['e7d5'],
        },
        '7.Nge2': {
          text: 'White develops and keeps the f2 pawn free to move.',
        },
        '7...Nd7': {
          text: 'The other knight develops and supports ...c5 or ...Nb6 against c4.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Solid center',
        summary: 'd5 is well defended and both knights are out. Black can choose between ...dxc4 and ...c5 to free the position.',
      },
      engineChecks: [{ label: '7...Nd7', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}

/** Module H: 4.g4, the most direct attack on the bishop. */
export const caroBayonet: VariationDefinition = {
  id: 'caro.advance.bayonet',
  parentId: 'caro.advance',
  name: 'Bayonet Attack',
  eco: 'B12',
  classificationName: 'Caro-Kann Defense: Advance Variation, Bayonet Attack',
  category: 'advance',
  track: 'main',
  startMoves: `${AV} 4.g4`,
  description:
    'White attacks the bishop with the g-pawn at once. The bishop answers with a threat of its own on h1, and when White sacrifices a pawn with e6, Black develops instead of grabbing.',
  difficulty: 'intermediate',
  styles: ['tactical', 'solid'],
  strategicThemes: ['Answering a threat with a threat', 'Using the dark squares weakened by g4 and f3'],
  tacticalThemes: ['The bishop on e4 against the h1 rook', 'The pawn sacrifice e6'],
  lines: [
    {
      id: 'ck.bayonet.main',
      name: 'Main line: 4...Be4 5.f3 Bg6 6.e6',
      kind: 'principal',
      moves: `${AV} 4.g4 Be4 5.f3 Bg6 6.e6 Qd6 7.exf7+ Bxf7`,
      notes: {
        '4.g4': {
          text: 'The pawn attacks the bishop straight away.',
          arrows: ['g4f5:red'],
        },
        '4...Be4': {
          text: 'The bishop goes to e4 with a threat: after g4 the long diagonal is open, and it attacks the h1 rook.',
          threat: '...Bxh1, winning the rook.',
          arrows: ['e4h1:red'],
          motifs: ['Counterattack'],
        },
        '5.f3': {
          text: 'White blocks the diagonal and attacks the bishop again.',
        },
        '5...Bg6': {
          text: 'The bishop retreats. White\'s pawns on f3 and g4 have left holes on the dark squares.',
          squares: ['g3:orange', 'f4:orange'],
        },
        '6.e6': {
          text: 'White gives a pawn to open lines toward Black\'s king.',
          arrows: ['e6f7:red'],
        },
        '6...Qd6': {
          text: 'Black does not take. The queen develops and aims at the dark squares around White\'s king.',
          arrows: ['d6g3', 'd6h2'],
        },
        '7.exf7+': {
          text: 'White takes on f7 with check.',
        },
        '7...Bxf7': {
          text: 'The bishop recaptures. The material is level and Black\'s bishop is safe on f7.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Level material, loose white pawns',
        summary: 'The pawn sacrifice has gone, and White\'s f3 and g4 pawns leave the dark squares weak. Black develops with ...Nd7 and ...Nf6.',
      },
      engineChecks: [{ label: '7...Bxf7', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
  ],
}
