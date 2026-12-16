import type { VariationDefinition } from '../../opening.types.ts'

const TK = '1.e4 c6 2.Nc3 d5 3.Nf3 Bg4 4.h3 Bxf3 5.Qxf3 e6'
const MA = '1.e4 c6 2.d4 d5 3.f3'
const AP = '1.e4 c6 2.c4 d5 3.exd5 cxd5'

/** Module I: the Two Knights Attack, 2.Nc3 and 3.Nf3. */
export const caroTwoKnights: VariationDefinition = {
  id: 'caro.two-knights',
  parentId: null,
  name: 'Two Knights Attack',
  eco: 'B11',
  classificationName: 'Caro-Kann Defense: Two Knights Attack, Mindeno Variation',
  category: 'other',
  track: 'main',
  startMoves: '1.e4 c6 2.Nc3 d5 3.Nf3 Bg4',
  description:
    'White develops both knights before deciding on d4. Black pins the f3 knight, gives up the bishop for it and builds a solid light-square set-up with ...e6 and ...Nf6.',
  difficulty: 'beginner',
  styles: ['solid', 'positional'],
  strategicThemes: ['Giving up the bishop for the f3 knight', 'Pawns on light squares after the bishop trade'],
  tacticalThemes: ['The pin ...Bg4'],
  lines: [
    {
      id: 'ck.tk.main',
      name: 'Main line: 6.Be2 Nf6 7.O-O Nbd7 8.d4',
      kind: 'principal',
      moves: `${TK} 6.Be2 Nf6 7.O-O Nbd7 8.d4 dxe4 9.Nxe4 Nxe4`,
      notes: {
        '2.Nc3': {
          text: 'White develops the knight first and keeps the choice between d4 and a slower set-up.',
        },
        '2...d5': {
          text: 'Black strikes at e4 as usual.',
          arrows: ['d5e4:red'],
        },
        '3.Nf3': {
          text: 'The second knight comes out. White does not hurry with d4.',
        },
        '3...Bg4': {
          text: 'The bishop pins the f3 knight, which defends e5 and d4.',
          arrows: ['g4d1'],
          motifs: ['Pin'],
        },
        '4.h3': {
          text: 'White asks the bishop to decide.',
        },
        '4...Bxf3': {
          text: 'Black gives up the bishop pair, but White\'s queen has to come out early to recapture and Black gains time.',
          motifs: ['Exchanging pieces'],
        },
        '5.Qxf3': {
          text: 'The queen recaptures and now looks at f7 and d5.',
          arrows: ['f3f7'],
        },
        '5...e6': {
          text: 'With the light-squared bishop gone, Black puts the pawns on light squares: c6, d5 and e6 form a solid wall.',
          squares: ['c6', 'd5', 'e6'],
        },
        '6.Be2': {
          text: 'A quiet development. White plans to castle and then choose the moment for d4.',
        },
        '6...Nf6': {
          text: 'The knight develops and adds pressure on e4.',
          arrows: ['f6e4:red'],
        },
        '7.O-O': {
          text: 'White castles.',
        },
        '7...Nbd7': {
          text: 'The other knight develops and keeps c6 for the pawn chain.',
        },
        '8.d4': {
          text: 'Now White takes the center.',
        },
        '8...dxe4': {
          text: 'Black gives up the center pawn to trade on e4 and free the position.',
        },
        '9.Nxe4': {
          text: 'The knight recaptures.',
        },
        '9...Nxe4': {
          text: 'One more pair of knights is traded. Fewer pieces suit Black, who has no weaknesses.',
          plan: 'After 10.Qxe4 Black continues with ...Be7 or ...Nf6 and castles.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Simplified and solid',
        summary:
          'White has the bishop pair, but Black has no weak squares and has already traded two minor pieces. Black finishes development with ...Be7 and ...O-O.',
      },
      engineChecks: [{ label: '9...Nxe4', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters', 'wikipedia-caro-kann'],
    },
    {
      id: 'ck.tk.d4',
      name: '6.d4: White takes the center at once',
      kind: 'opponent-branch',
      moves: `${TK} 6.d4 Nf6 7.Bd3 dxe4 8.Nxe4 Nxe4 9.Bxe4`,
      notes: {
        '6.d4': {
          text: 'White builds the center straight away.',
        },
        '6...Nf6': {
          text: 'The knight develops and attacks e4.',
          arrows: ['f6e4:red'],
        },
        '7.Bd3': {
          text: 'The bishop defends e4.',
        },
        '7...dxe4': {
          text: 'Black takes, and the trades begin.',
        },
        '8.Nxe4': {
          text: 'The knight recaptures.',
        },
        '8...Nxe4': {
          text: 'Black trades the knights. Taking on d4 instead would let White open lines while Black is behind in development.',
        },
        '9.Bxe4': {
          text: 'The bishop recaptures and stands well on e4.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Develop and castle',
        summary: 'Black continues with ...Nd7 and ...Nf6 or ...Be7 and castles. White keeps a small edge thanks to the bishop pair and more space, but Black has no weaknesses.',
      },
      engineChecks: [{ label: '8...Nxe4', claim: 'White is slightly better, but Black is solid.' }],
      sources: ['lichess-masters'],
    },
    {
      id: 'ck.tk.d3',
      name: '6.d3: a slow set-up',
      kind: 'opponent-branch',
      moves: `${TK} 6.d3 Nd7 7.Bd2 Ngf6`,
      notes: {
        '6.d3': {
          text: 'White supports e4 with a pawn and keeps the center closed.',
        },
        '6...Nd7': {
          text: 'The knight develops first so that ...Ngf6 does not run into e5.',
        },
        '7.Bd2': {
          text: 'White prepares to castle queenside.',
        },
        '7...Ngf6': {
          text: 'Both knights are out and e4 is under pressure. Black will continue with ...Bd6 or ...Bc5 and castle.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'A calm position',
        summary: 'White plays slowly, so Black can develop freely. The light-square wall c6-d5-e6 keeps White\'s queen and bishop quiet.',
      },
      engineChecks: [{ label: '7...Ngf6', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}

/** Module J: 3.f3, White supports e4 with a pawn. */
export const caroMaroczy: VariationDefinition = {
  id: 'caro.maroczy',
  parentId: null,
  name: 'Maróczy Variation',
  eco: 'B12',
  classificationName: 'Caro-Kann Defense: Maróczy Variation',
  category: 'other',
  track: 'main',
  startMoves: MA,
  description:
    'White supports e4 with the f-pawn and aims for a big center. Black answers with ...e6 and ...Bb4, pressing on e4 and using the dark squares that f3 has left behind.',
  difficulty: 'intermediate',
  styles: ['positional', 'solid'],
  strategicThemes: ['Pressure on e4', 'Trading the light-squared bishops with ...Ba6'],
  tacticalThemes: ['The pin ...Bb4'],
  lines: [
    {
      id: 'ck.maroczy.main',
      name: 'Main line: 3...e6 4.Nc3 Bb4',
      kind: 'principal',
      moves: `${MA} e6 4.Nc3 Bb4 5.Bf4 Ne7 6.Qd3 b6 7.Ne2 Ba6 8.Qe3 O-O`,
      notes: {
        '3.f3': {
          text: 'White defends e4 with a pawn instead of a piece. The f3 pawn takes the f3 square from the knight and weakens the dark squares around White\'s king.',
          squares: ['e3:orange', 'g3:orange'],
        },
        '3...e6': {
          text: 'Black supports d5 and opens the way for the f8-bishop.',
        },
        '4.Nc3': {
          text: 'The knight defends e4 a second time.',
        },
        '4...Bb4': {
          text: 'The bishop pins the knight, so e4 again has only the f3 pawn to defend it.',
          arrows: ['b4c3', 'd5e4:red'],
          motifs: ['Pin'],
        },
        '5.Bf4': {
          text: 'White develops the bishop outside the pawn chain.',
        },
        '5...Ne7': {
          text: 'The knight goes to e7, because f6 would run into e5. From e7 it can go to g6 and hit the f4-bishop.',
          arrows: ['e7g6'],
        },
        '6.Qd3': {
          text: 'The queen supports e4 and prepares queenside castling.',
        },
        '6...b6': {
          text: 'Black prepares ...Ba6 to trade off White\'s light-squared bishop and to hit the queen on d3.',
          arrows: ['c8a6'],
        },
        '7.Ne2': {
          text: 'White develops and covers c3.',
        },
        '7...Ba6': {
          text: 'The bishop attacks the queen.',
          arrows: ['a6d3:red'],
        },
        '8.Qe3': {
          text: 'The queen steps away. The bishop on a6 now looks at the e2 knight, and White\'s f1-bishop stays shut in behind it for a while.',
          arrows: ['a6e2'],
        },
        '8...O-O': {
          text: 'Black castles. The pieces are placed to fight for e4, and the bishop on a6 makes White\'s kingside development awkward.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Pressure on the center',
        summary: 'Black has castled and keeps pressure on e4 and the light squares. White will probably castle queenside, and Black can answer with ...c5 or ...dxe4 to open the position.',
      },
      engineChecks: [{ label: '8...O-O', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'ck.maroczy.be3',
      name: '4.Be3: Black opens the f-file',
      kind: 'opponent-branch',
      moves: `${MA} e6 4.Be3 dxe4 5.Nd2 exf3 6.Ngxf3 Nf6`,
      notes: {
        '4.Be3': {
          text: 'White protects d4 and leaves c3 free for the pawn.',
        },
        '4...dxe4': {
          text: 'Black takes on e4 at once.',
        },
        '5.Nd2': {
          text: 'White offers a pawn: after ...exf3 the knight recaptures and White gets quick development.',
        },
        '5...exf3': {
          text: 'Black removes the pawn and keeps White from getting a pawn back on e4.',
        },
        '6.Ngxf3': {
          text: 'The knight recaptures. White is a pawn down, but has quick development and the open f-file.',
        },
        '6...Nf6': {
          text: 'The knight develops to its natural square, now that no pawn on e5 can chase it.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Open position',
        summary: 'Black is a pawn up and solid. Next come ...Be7 or ...Bd6 and castling, while White hopes for activity along the f-file in return for the pawn.',
      },
      engineChecks: [{ label: '6...Nf6', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}

/** Module K: 2.c4, the Accelerated Panov. */
export const caroAcceleratedPanov: VariationDefinition = {
  id: 'caro.accelerated-panov',
  parentId: null,
  name: 'Accelerated Panov Attack',
  eco: 'B10',
  classificationName: 'Caro-Kann Defense: Accelerated Panov Attack',
  category: 'other',
  track: 'main',
  startMoves: '1.e4 c6 2.c4',
  description:
    'White plays c4 before d4. Black answers with ...d5 and, after the exchanges, gets an open position with a knight on d5. If White plays d4 the game goes back to the Panov Attack.',
  difficulty: 'intermediate',
  styles: ['positional', 'classical'],
  strategicThemes: ['A knight on d5', 'Quick development in an open position'],
  tacticalThemes: ['Answering Bb5+ with ...Nbd7'],
  lines: [
    {
      id: 'ck.ap.main',
      name: 'Main line: 4.cxd5 Nf6 5.Nc3 Nxd5',
      kind: 'principal',
      moves: `${AP} 4.cxd5 Nf6 5.Nc3 Nxd5 6.Nf3 Nc6 7.Bb5 e6 8.O-O Be7 9.d4 O-O`,
      notes: {
        '2.c4': {
          text: 'White grabs space on the queenside before playing d4.',
        },
        '2...d5': {
          text: 'Black still strikes in the center.',
          arrows: ['d5e4:red'],
        },
        '3.exd5': {
          text: 'White exchanges.',
        },
        '3...cxd5': {
          text: 'The c-pawn recaptures and attacks c4.',
          arrows: ['d5c4:red'],
        },
        '4.cxd5': {
          text: 'White takes again. Black will win the pawn back.',
        },
        '4...Nf6': {
          text: 'Black develops first and takes on d5 with the knight next. Taking with the queen would let White gain time with Nc3.',
          arrows: ['f6d5'],
        },
        '5.Nc3': {
          text: 'White defends d5 for now.',
        },
        '5...Nxd5': {
          text: 'Black wins the pawn back. The knight is strong on d5 because no White pawn can chase it.',
          squares: ['d5'],
        },
        '6.Nf3': {
          text: 'White develops.',
        },
        '6...Nc6': {
          text: 'The knight develops and controls d4 and e5.',
          arrows: ['c6d4', 'c6e5'],
        },
        '7.Bb5': {
          text: 'The bishop pins the c6 knight.',
          arrows: ['b5c6:red'],
        },
        '7...e6': {
          text: 'Black opens the f8-bishop and supports the d5 knight.',
        },
        '8.O-O': {
          text: 'White castles.',
        },
        '8...Be7': {
          text: 'Black is one move from castling.',
        },
        '9.d4': {
          text: 'White finally plays d4. It is an isolated pawn, the same structure as in the Panov.',
          squares: ['d4:orange'],
        },
        '9...O-O': {
          text: 'Black castles, with the knight blockading on d5.',
          plan: 'Press d4 and trade pieces, as in the Panov.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Isolated pawn structure',
        summary: 'The game has reached the typical isolated-pawn position of the Panov. Black is safe, with a good knight on d5 and pressure on d4.',
      },
      engineChecks: [{ label: '9...O-O', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'ck.ap.bb5',
      name: '5.Bb5+: White keeps the pawn for now',
      kind: 'opponent-branch',
      moves: `${AP} 4.cxd5 Nf6 5.Bb5+ Nbd7 6.Nc3 a6 7.Qa4 Rb8`,
      notes: {
        '5.Bb5+': {
          text: 'The check stops Black from taking on d5 at once.',
        },
        '5...Nbd7': {
          text: 'The knight blocks the check and develops.',
        },
        '6.Nc3': {
          text: 'White defends d5.',
        },
        '6...a6': {
          text: 'Black asks the bishop what it wants.',
          arrows: ['a6b5:red'],
        },
        '7.Qa4': {
          text: 'White keeps the pin on the d7 knight.',
        },
        '7...Rb8': {
          text: 'The rook prepares ...b5, which drives the bishop away and then Black wins back d5.',
          arrows: ['b7b5'],
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Black wins back the pawn',
        summary: 'Black plays ...b5 next and then takes on d5. White\'s pieces stand on the queenside, far from the king.',
      },
      engineChecks: [{ label: '7...Rb8', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
    {
      id: 'ck.ap.d4',
      name: '4.d4: the Panov Attack',
      kind: 'opponent-branch',
      moves: `${AP} 4.d4`,
      notes: {
        '4.d4': {
          text: 'With d4 the position is exactly the one from the Panov Attack (1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4).',
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Panov Attack',
        summary: 'The game has transposed to the Panov Attack. Continue with 4...Nf6.',
        transposesTo: 'caro.panov',
      },
      sources: ['lichess-masters'],
    },
  ],
}
