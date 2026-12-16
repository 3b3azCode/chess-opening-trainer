import type { VariationDefinition } from '../../opening.types.ts'

const EX = '1.e4 c6 2.d4 d5 3.exd5 cxd5'
const PA = `${EX} 4.c4`

/** Module D: the Exchange Variation, 3.exd5 cxd5 4.Bd3. */
export const caroExchange: VariationDefinition = {
  id: 'caro.exchange',
  parentId: null,
  name: 'Exchange Variation',
  eco: 'B13',
  classificationName: 'Caro-Kann Defense: Exchange Variation',
  category: 'exchange',
  track: 'main',
  startMoves: '1.e4 c6 2.d4 d5 3.exd5',
  description:
    'White exchanges on d5 and Black recaptures with the c-pawn, keeping a pawn in the center. In the quiet 4.Bd3 line Black develops the light-squared bishop actively and later attacks White\'s queenside pawns.',
  difficulty: 'beginner',
  styles: ['solid', 'positional'],
  strategicThemes: ['Recapturing toward the center with ...cxd5', 'Developing the c8-bishop before ...e6', 'Trading the dark-squared bishops', 'A queenside minority attack with ...b5-b4'],
  tacticalThemes: ['Defending b7 after Qb3'],
  lines: [
    {
      id: 'ck.exchange.main',
      name: 'Main line: 4.Bd3 Nc6 5.c3 Nf6 6.Bf4 Bg4',
      kind: 'principal',
      moves: `${EX} 4.Bd3 Nc6 5.c3 Nf6 6.Bf4 Bg4 7.Qb3 Qd7 8.Nd2 e6 9.Ngf3 Bd6 10.Bxd6 Qxd6`,
      notes: {
        '3.exd5': {
          text: 'White releases the tension in the center straight away.',
        },
        '3...cxd5': {
          text: 'This is why Black played 1...c6: the c-pawn recaptures and Black keeps a pawn on d5. The c-file is now half-open for Black.',
          squares: ['d5'],
          motifs: ['Recapturing toward the center'],
        },
        '4.Bd3': {
          text: 'The bishop controls f5, the square Black\'s c8-bishop would like to use.',
          arrows: ['d3f5'],
        },
        '4...Nc6': {
          text: 'The knight develops and puts pressure on d4.',
          arrows: ['c6d4:red'],
        },
        '5.c3': {
          text: 'White supports d4 with a pawn. The structure c3-d4 is solid but slightly passive.',
        },
        '5...Nf6': {
          text: 'A natural developing move that also controls e4.',
        },
        '6.Bf4': {
          text: 'White develops the dark-squared bishop actively before playing Nf3 or e3.',
        },
        '6...Bg4': {
          text: 'Since f5 is covered by the d3-bishop, the c8-bishop goes to g4 instead. It is developed before ...e6 shuts it in, and it attacks the queen on d1.',
          plan: 'Continue with ...e6, ...Bd6 and castling.',
          arrows: ['g4d1:red'],
          motifs: ['Developing the c8-bishop early'],
        },
        '7.Qb3': {
          text: 'With the bishop gone from c8, b7 is no longer protected. The queen attacks it.',
          threat: 'Qxb7, winning a pawn.',
          arrows: ['b3b7:red'],
        },
        '7...Qd7': {
          text: 'The queen defends b7. It looks modest, but it keeps everything protected and leaves the bishop on its active square.',
          arrows: ['d7b7'],
        },
        '8.Nd2': {
          text: 'The knight goes to d2 so that Nf3 can follow without allowing ...Bxf3 to damage White\'s pawns.',
        },
        '8...e6': {
          text: 'Now ...e6 costs nothing: the bishop is already outside, and the f8-bishop can come out.',
        },
        '9.Ngf3': {
          text: 'White completes the knight development.',
        },
        '9...Bd6': {
          text: 'Black offers to trade the dark-squared bishops. White\'s f4-bishop is one of its best pieces.',
          arrows: ['d6f4'],
          motifs: ['Exchanging pieces'],
        },
        '10.Bxd6': {
          text: 'White takes.',
        },
        '10...Qxd6': {
          text: 'The queen recaptures and is now better placed on d6 than on d7.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Comfortable equality',
        summary:
          'Black has developed every piece outside the pawn chain and traded White\'s active bishop. Next come ...O-O and, later, the minority attack ...b5-b4 against White\'s c3 pawn.',
      },
      engineChecks: [{ label: '10...Qxd6', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters', 'wikipedia-caro-kann'],
    },
    {
      id: 'ck.exchange.h3',
      name: '6.h3: White stops ...Bg4',
      kind: 'opponent-branch',
      moves: `${EX} 4.Bd3 Nc6 5.c3 Nf6 6.h3 g6 7.Nf3 Bf5 8.O-O Bxd3 9.Qxd3 Bg7`,
      notes: {
        '6.h3': {
          text: 'White takes the g4 square from the bishop.',
          squares: ['g4:red'],
        },
        '6...g6': {
          text: 'Black prepares ...Bf5: the g6 pawn supports f5, and the f8-bishop will go to g7.',
          arrows: ['g6f5'],
        },
        '7.Nf3': {
          text: 'White develops normally.',
        },
        '7...Bf5': {
          text: 'The bishop challenges White\'s d3-bishop. If White does not take, Black takes on d3.',
          arrows: ['f5d3:red'],
        },
        '8.O-O': {
          text: 'White castles and leaves the decision to Black.',
        },
        '8...Bxd3': {
          text: 'Black trades the bishops. White\'s light-squared bishop was its best attacking piece.',
          motifs: ['Exchanging pieces'],
        },
        '9.Qxd3': {
          text: 'The queen recaptures.',
        },
        '9...Bg7': {
          text: 'The bishop goes to the long diagonal. Black is ready to castle.',
          arrows: ['g7d4'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Fianchetto set-up',
        summary: 'The light-squared bishops are gone and Black\'s king will be safe behind the g6 pawn after ...O-O. The plan stays the same: pressure on d4 and play on the queenside.',
      },
      engineChecks: [{ label: '9...Bg7', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}

/** Module E: the Panov Attack, 4.c4, and the isolated queen's pawn. */
export const caroPanov: VariationDefinition = {
  id: 'caro.panov',
  parentId: 'caro.exchange',
  name: 'Panov Attack',
  eco: 'B13',
  classificationName: 'Caro-Kann Defense: Panov Attack',
  category: 'exchange',
  track: 'main',
  startMoves: PA,
  description:
    'White attacks d5 again with 4.c4. After the exchanges White usually keeps an isolated pawn on d4. Black blockades the square in front of it, puts pressure on the pawn and is happy to trade pieces.',
  difficulty: 'intermediate',
  styles: ['positional', 'classical'],
  strategicThemes: ['Blockading the isolated pawn on d5', 'Pressure on d4', 'Trading pieces against an isolated pawn'],
  tacticalThemes: ['The pin ...Bb4'],
  lines: [
    {
      id: 'ck.panov.main',
      name: 'Main line: 6...Bb4 7.cxd5 Nxd5 8.Bd2',
      kind: 'principal',
      moves: `${PA} Nf6 5.Nc3 e6 6.Nf3 Bb4 7.cxd5 Nxd5 8.Bd2 Nc6 9.Bd3 O-O`,
      notes: {
        '4.c4': {
          text: 'White attacks d5 a second time and is ready to accept an isolated pawn on d4 in return for free piece play.',
          arrows: ['c4d5:red'],
        },
        '4...Nf6': {
          text: 'The knight defends d5 and develops.',
          arrows: ['f6d5'],
        },
        '5.Nc3': {
          text: 'A third attacker on d5.',
          arrows: ['c3d5:red'],
        },
        '5...e6': {
          text: 'The pawn supports d5 and opens the way for the f8-bishop.',
        },
        '6.Nf3': {
          text: 'White develops and covers e5.',
        },
        '6...Bb4': {
          text: 'The bishop pins the c3 knight to the king: for now it cannot take on d5.',
          arrows: ['b4e1'],
          motifs: ['Pin'],
        },
        '7.cxd5': {
          text: 'White exchanges on d5.',
        },
        '7...Nxd5': {
          text: 'Black recaptures with the knight. White\'s d4 pawn is now isolated, and the knight sits on d5, the square right in front of it.',
          squares: ['d4:orange', 'd5'],
          motifs: ['Blockade'],
        },
        '8.Bd2': {
          text: 'White breaks the pin so that the c3 knight is free again.',
        },
        '8...Nc6': {
          text: 'The knight joins the pressure on d4.',
          arrows: ['c6d4:red'],
        },
        '9.Bd3': {
          text: 'White develops the bishop toward Black\'s kingside.',
        },
        '9...O-O': {
          text: 'Black castles. Every minor piece is out and the d5 knight blockades the isolated pawn.',
          plan: 'Keep pressing d4, trade pieces when possible: the fewer pieces, the weaker an isolated pawn becomes.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Isolated pawn position',
        summary:
          'White has active pieces and an isolated pawn on d4; Black has a solid position and a knight on d5. Black aims to trade pieces and attack d4, while White hopes for an attack before that happens.',
      },
      engineChecks: [{ label: '9...O-O', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters', 'wikipedia-caro-kann'],
    },
    {
      id: 'ck.panov.qc2',
      name: '8.Qc2: the queen aims at h7',
      kind: 'opponent-branch',
      moves: `${PA} Nf6 5.Nc3 e6 6.Nf3 Bb4 7.cxd5 Nxd5 8.Qc2 Nc6 9.Bd3 Ba5`,
      notes: {
        '8.Qc2': {
          text: 'The queen defends the c3 knight and prepares Bd3, lining up against h7.',
          arrows: ['c2h7'],
        },
        '8...Nc6': {
          text: 'Black develops and adds pressure on d4.',
          arrows: ['c6d4:red'],
        },
        '9.Bd3': {
          text: 'Queen and bishop now aim at h7 together.',
          arrows: ['d3h7:red'],
        },
        '9...Ba5': {
          text: 'The bishop steps back but keeps the pin on the c3 knight, and it is no longer exposed to a3.',
          arrows: ['a5e1'],
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Before castling',
        summary: 'Black keeps the pin and will castle next. With queen and bishop aiming at h7, Black should keep an eye on the kingside, for example with ...h6.',
      },
      engineChecks: [{ label: '9...Ba5', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
    {
      id: 'ck.panov.bd3',
      name: '7.Bd3 dxc4: White recaptures with the bishop',
      kind: 'opponent-branch',
      moves: `${PA} Nf6 5.Nc3 e6 6.Nf3 Bb4 7.Bd3 dxc4 8.Bxc4 O-O 9.O-O b6`,
      notes: {
        '7.Bd3': {
          text: 'White develops before exchanging on d5.',
        },
        '7...dxc4': {
          text: 'Black takes on c4, so the d3-bishop has to move again to recapture.',
        },
        '8.Bxc4': {
          text: 'The bishop recaptures. White again has an isolated pawn on d4.',
          squares: ['d4:orange'],
        },
        '8...O-O': {
          text: 'Black castles first.',
        },
        '9.O-O': {
          text: 'White castles too.',
        },
        '9...b6': {
          text: 'Black prepares ...Bb7: from the long diagonal the bishop watches d5 and e4.',
          arrows: ['c8b7', 'b7e4'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Isolated pawn, bishop to b7',
        summary: 'Black develops the last bishop to b7 and controls d5. The plans are those of the main line: blockade d5 and pressure on d4. The same position also arises from the Nimzo-Indian Defense (1.d4 Nf6 2.c4 e6 3.Nc3 Bb4).',
      },
      engineChecks: [{ label: '9...b6', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}
