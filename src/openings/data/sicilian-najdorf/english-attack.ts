import type { VariationDefinition } from '../../opening.types.ts'

const NJ = '1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6'

/**
 * Module B: the English Attack, 6.Be3. White plans f3, Qd2, long castling and a kingside pawn storm.
 * Black answers 6...e5 and fights for the d5 square.
 */
export const najdorfEnglishAttack: VariationDefinition = {
  id: 'najdorf.english-attack',
  parentId: null,
  name: 'English Attack',
  eco: 'B90',
  classificationName: 'Sicilian Defense: Najdorf Variation, English Attack',
  category: 'english',
  track: 'main',
  startMoves: `${NJ} 6.Be3`,
  description:
    'White develops the bishop to e3 and plans f3, Qd2, long castling and a pawn storm with g4. Black kicks the d4 knight with ...e5, puts the bishop on e6 to control d5, and either stops g4 with ...h5 or races on the queenside.',
  difficulty: 'advanced',
  styles: ['aggressive', 'tactical'],
  strategicThemes: ['The fight for the d5 square', 'Opposite-side castling', 'Pawn storms on both wings'],
  tacticalThemes: ['Kicking a knight with a pawn', 'Racing attacks'],
  lines: [
    {
      id: 'nj.ea.main',
      name: 'Main line: 8...h5 9.Nd5 Bxd5',
      kind: 'principal',
      moves: `${NJ} 6.Be3 e5 7.Nb3 Be6 8.f3 h5 9.Nd5 Bxd5 10.exd5 Nbd7 11.Qd2 g6 12.Be2 Bg7`,
      notes: {
        '6.Be3': {
          text: 'The English Attack. The bishop develops and supports the d4 knight. White intends f3, Qd2, castling queenside and a pawn storm with g4 and g5.',
          plan: 'White wants to castle long and attack Black\'s king with the kingside pawns.',
        },
        '6...e5': {
          text: 'Black gains time by attacking the d4 knight and claims space in the center. In return the d6 pawn becomes backward and the d5 square becomes a hole, so Black must control d5 with pieces.',
          arrows: ['e5d4:red'],
          squares: ['d5'],
          motifs: ['Kicking a knight with a pawn', 'Fighting for a key square'],
        },
        '7.Nb3': {
          text: 'The knight retreats to b3, where it stays out of the way and can later go to d2 or a5.',
        },
        '7...Be6': {
          text: 'The bishop controls d5, the most important square in this structure.',
          arrows: ['e6d5'],
          squares: ['d5'],
        },
        '8.f3': {
          text: 'A key move of the English Attack. It supports e4, prepares g4, and stops ...Ng4 from chasing the e3-bishop.',
          arrows: ['f3g4'],
        },
        '8...h5': {
          text: 'Black stops g4, White\'s main way to attack. The pawn on h5 makes a kingside pawn storm much slower.',
          arrows: ['h5g4:red'],
          motifs: ['Prophylaxis'],
        },
        '9.Nd5': {
          text: 'White occupies the d5 square at once and offers to trade the knight for Black\'s good bishop.',
          squares: ['d5'],
        },
        '9...Bxd5': {
          text: 'Black removes the knight before it settles on d5. After the trade no White piece can use the square.',
          motifs: ['Exchanging pieces'],
        },
        '10.exd5': {
          text: 'White recaptures with the pawn. The center is now closed: White\'s d5 pawn faces Black\'s pawns on d6 and e5.',
          squares: ['d5', 'd6', 'e5'],
        },
        '10...Nbd7': {
          text: 'The knight develops and supports e5. Later it can come to c5 or b6.',
        },
        '11.Qd2': {
          text: 'The queen connects the rooks and keeps the choice between castling on either side.',
        },
        '11...g6': {
          text: 'Black prepares to develop the bishop on g7, where it protects the king.',
          arrows: ['f8g7'],
        },
        '12.Be2': {
          text: 'White finishes the kingside development and prepares to castle short.',
        },
        '12...Bg7': {
          text: 'The bishop is developed and Black is ready to castle. With the center closed, both sides now play on the wings.',
          plan: 'Castle short, then prepare ...f5 to gain space on the kingside.',
          arrows: ['f7f5'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'A closed center',
        summary:
          'The center is blocked and Black has a sound position. Black castles and later plays ...f5; White looks for play on the queenside with c4 and a4.',
      },
      engineChecks: [{ label: '12...Bg7', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'nj.ea.be7',
      name: 'Alternative: 8...Be7 and opposite-side castling',
      kind: 'alternative',
      moves: `${NJ} 6.Be3 e5 7.Nb3 Be6 8.f3 Be7 9.Qd2 O-O 10.O-O-O Nbd7 11.g4 b5 12.g5 b4`,
      notes: {
        '8...Be7': {
          text: 'Black allows g4 and develops quickly instead. The game becomes a race: White attacks on the kingside, Black on the queenside.',
          motifs: ['Racing attacks'],
        },
        '9.Qd2': {
          text: 'The queen prepares castling queenside and can later support Bh6.',
        },
        '9...O-O': {
          text: 'Black castles short. The kings will be on opposite sides, so speed matters more than material.',
        },
        '10.O-O-O': {
          text: 'White castles long. Now both sides push the pawns in front of the opponent\'s king.',
        },
        '10...Nbd7': {
          text: 'The knight develops and keeps the c-file open for a rook. It can go to b6 to support the attack.',
        },
        '11.g4': {
          text: 'The pawn storm begins. White wants to drive the f6 knight away with g5.',
          arrows: ['g4g5'],
        },
        '11...b5': {
          text: 'Black starts the counterattack at once. The b-pawn heads for b4 to chase the c3 knight.',
          arrows: ['b5b4'],
        },
        '12.g5': {
          text: 'The knight on f6 is attacked.',
          arrows: ['g5f6:red'],
        },
        '12...b4': {
          text: 'Black answers with an attack of its own on the c3 knight. In opposite-side races, a counterattack is often better than retreating.',
          arrows: ['b4c3:red'],
          plan: 'After the knights move, Black opens lines with ...a5 and ...a4 against White\'s king.',
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'The race is on',
        summary:
          'Both sides attack the other king with pawns. Black must keep the counterattack going; a single slow move can decide the game.',
      },
      sources: ['lichess-masters'],
    },
    {
      id: 'nj.ea.qd2',
      name: '8.Qd2: White delays f3',
      kind: 'opponent-branch',
      moves: `${NJ} 6.Be3 e5 7.Nb3 Be6 8.Qd2 Nbd7 9.f3 b5 10.O-O-O Be7`,
      notes: {
        '8.Qd2': {
          text: 'White plays the queen first and keeps f3 for later.',
        },
        '8...Nbd7': {
          text: 'Black develops the knight and keeps the plans flexible.',
        },
        '9.f3': {
          text: 'Now White supports e4 and prepares g4, reaching the usual English Attack set-up.',
        },
        '9...b5': {
          text: 'Black gains space on the queenside before White castles there. The pawn can go on to b4 to chase the c3 knight.',
          arrows: ['b5b4'],
        },
        '10.O-O-O': {
          text: 'White castles long, next to Black\'s advancing pawns.',
        },
        '10...Be7': {
          text: 'The bishop develops and Black is ready to castle. Black\'s pawn storm on the queenside has already started.',
          plan: 'Castle short and continue with ...b4 or ...Nb6 and ...Rc8.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Ready to castle',
        summary: 'Black has developed and gained space on the queenside, where White\'s king stands. Black castles and pushes ...b4.',
      },
      sources: ['lichess-masters'],
    },
    {
      id: 'nj.ea.nf3',
      name: '7.Nf3: a quieter retreat',
      kind: 'opponent-branch',
      moves: `${NJ} 6.Be3 e5 7.Nf3 Be7 8.Bc4 O-O 9.O-O Be6 10.Bb3 Nc6`,
      notes: {
        '7.Nf3': {
          text: 'The knight retreats to f3, where it watches e5 and d4. White plans a calmer game with Bc4 and castling short.',
        },
        '7...Be7': {
          text: 'Black develops the bishop and prepares to castle.',
        },
        '8.Bc4': {
          text: 'The bishop aims at f7 and the d5 square.',
          arrows: ['c4f7'],
        },
        '8...O-O': {
          text: 'Black castles and takes the king away from the bishop\'s diagonal.',
        },
        '9.O-O': {
          text: 'White castles too. Both kings are on the same side, so the game is calmer than in the main lines.',
        },
        '9...Be6': {
          text: 'Black challenges the active c4-bishop and controls d5.',
          arrows: ['e6c4:red'],
          squares: ['d5'],
        },
        '10.Bb3': {
          text: 'White keeps the bishop and avoids the trade.',
        },
        '10...Nc6': {
          text: 'The last minor piece develops. Black has a comfortable position with easy play.',
          plan: 'Continue with ...Rc8 and look for ...b5 or ...d5 when it is safe.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Comfortable development',
        summary: 'Black has developed every piece and controls d5. The position is balanced and Black has no weaknesses White can attack easily.',
      },
      engineChecks: [{ label: '10...Nc6', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}
