import type { VariationDefinition } from '../../opening.types.ts'

const GP = '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5'
const MAIN = `${GP} 4.c3 Nf6 5.d3`

/** Module C: the quiet c3 + d3 Italian, the main positional path of this repertoire. */
export const giuocoPianissimo: VariationDefinition = {
  id: 'italian.giuoco-piano.pianissimo',
  parentId: 'italian.giuoco-piano',
  name: 'Giuoco Pianissimo',
  eco: 'C54',
  classificationName: 'Italian Game: Classical Variation, Giuoco Pianissimo',
  category: 'positional',
  track: 'main',
  startMoves: MAIN,
  alternativeStarts: [`${GP} 4.d3`, `${GP} 4.O-O Nf6 5.d3`],
  description:
    'White supports e4 with d3, prepares d4 with c3 and castles, then improves slowly: Re1, Bb3, h3, and the knight tour Nbd2-f1-g3. The central break d3-d4 comes only when it gains something.',
  difficulty: 'intermediate',
  styles: ['positional', 'solid'],
  strategicThemes: [
    'Keeping central tension',
    'The Nbd2-f1-g3 knight tour',
    'Preventing ...Bg4 and ...Ng4 with h3',
    'Preserving the light-squared bishop on b3 or c2',
    'Queenside space with a4',
    'Timing the d3-d4 break',
  ],
  tacticalThemes: ['...d5 counterplay against e4', 'Premature Ng5 attacks', 'Pins on the f3-knight'],
  lines: [
    {
      id: 'pian.main',
      name: 'Main line: Re1, Bb3, h3 and the knight tour',
      kind: 'principal',
      moves: `${MAIN} d6 6.O-O O-O 7.Re1 a6 8.Bb3 Ba7 9.h3 h6 10.Nbd2 Re8 11.Nf1 Be6 12.Bc2 d5 13.Ng3`,
      notes: {
        '4.c3': {
          text: 'In the quiet system, c3 has two jobs: it prepares a later d4, and it gives the bishop a retreat square on c2 if Black chases it with ...Na5.',
          arrows: ['c3d4'],
        },
        '5.d3': {
          text: 'The defining move of the Giuoco Pianissimo. White protects e4 with a pawn instead of rushing d4, so Black\'s ...Nxe4 tricks disappear and White can develop calmly.',
          plan: 'Castle, put a rook on e1, keep the bishop on the a2-g8 diagonal, and only then think about d4.',
          arrows: ['d3e4'],
          motifs: ['Solid center', 'Flexible pawn structure'],
        },
        '5...d6': {
          text: 'Black also supports e5 with a pawn. Both sides now have stable centers, so the game is decided by piece placement rather than early tactics.',
        },
        '6.O-O': { text: 'King safety first: White castles before any central action.' },
        '7.Re1': {
          text: 'The rook defends e4 a second time. That frees the f3-knight from defending e5 duties and prepares the Nbd2-f1 maneuver, since f1 is now empty.',
          arrows: ['e1e4', 'b1d2', 'd2f1'],
        },
        '7...a6': {
          text: 'Black prepares a retreat square on a7 for the bishop and stops Bb5 or Nb5 ideas. It also makes ...b5 possible later.',
        },
        '8.Bb3': {
          text: 'White retreats the bishop before it can be hit by ...b5 or exchanged by ...Na5. On b3 it still points at f7 along the a2-g8 diagonal.',
          arrows: ['b3f7'],
          motifs: ['Preserving the Italian bishop'],
        },
        '8...Ba7': {
          text: 'The same idea for Black: the bishop leaves c5 before d3-d4 can gain time against it, and stays on the a7-g1 diagonal aiming at f2.',
          arrows: ['a7f2'],
        },
        '9.h3': {
          text: 'A key prophylactic move in these structures. It stops ...Bg4, which would pin the f3-knight, and ...Ng4, which would hit f2 together with the a7-bishop.',
          squares: ['g4:red'],
          motifs: ['Prophylaxis'],
        },
        '10.Nbd2': {
          text: 'The b1-knight starts its tour. On d2 it does not block the c-pawn, and from there it can reach f1 and then g3 or e3.',
          arrows: ['d2f1', 'f1g3'],
        },
        '11.Nf1': {
          text: 'The knight continues toward the kingside. From f1 it can go to g3, eyeing f5 and h5, or to e3, eyeing d5 and f5.',
          arrows: ['f1g3', 'f1e3'],
        },
        '11...Be6': {
          text: 'Black offers to trade the light-squared bishops. Exchanging on b3 would open the a-file for Black\'s rook and remove White\'s best attacking piece.',
          arrows: ['e6b3'],
        },
        '12.Bc2': {
          text: 'White keeps the bishop by stepping back to c2, where it supports e4 and can later aim at the kingside after d4 or a knight jump to f5.',
          arrows: ['c2h7'],
        },
        '12...d5': {
          text: 'Black uses the moment to strike in the center. The tension e4 against d5 now decides the middlegame.',
          arrows: ['d5e4:red'],
        },
        '13.Ng3': {
          text: 'The tour is complete. The knight defends e4 a second time and is ready for Nf5 or Nh5, pressuring Black\'s kingside.',
          plan: 'Depending on Black\'s next move: exd5 to open the e-file, or Qe2 and later d4 with all pieces in play.',
          arrows: ['g3f5', 'g3e4'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Typical slow-Italian middlegame',
        summary:
          'All White pieces are on their intended squares: rook on e1, bishop kept on c2, knight on g3, h3 played. The plan from here is a well-timed central break (d3-d4 or exd5) or kingside play with Nf5.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-italian-game', 'wikipedia-giuoco-piano'],
    },
    {
      id: 'pian.order-d3',
      name: 'Move order: 4.d3 Nf6 5.c3',
      kind: 'alternative',
      moves: `${GP} 4.d3 Nf6 5.c3`,
      notes: {
        '4.d3': {
          text: 'Playing d3 first keeps every option open and avoids some sharp lines after 4.c3. The cost is that White has committed to a slower plan with d4 needing two steps.',
          warning: 'If Black does not play ...Nf6, White can still choose between c3 and Nc3 setups.',
        },
        '5.c3': {
          text: 'This position is exactly the main line reached after 4.c3 Nf6 5.d3: the move order is different, the position is the same.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Back in the main Pianissimo position',
        summary: 'Same pawn structure and pieces as 4.c3 Nf6 5.d3, so the same plans apply.',
        transposesTo: 'italian.giuoco-piano.pianissimo',
      },
      sources: ['lichess-chess-openings', 'wikipedia-giuoco-piano'],
    },
    {
      id: 'pian.order-castle',
      name: 'Move order: 4.O-O Nf6 5.d3 d6 6.c3',
      kind: 'alternative',
      moves: `${GP} 4.O-O Nf6 5.d3 d6 6.c3`,
      notes: {
        '4.O-O': {
          text: 'Castling first is a common move order. It delays the pawn decisions, but Black gains some extra options, such as an early ...d5 before White has played c3.',
        },
        '6.c3': {
          text: 'With c3 added, the position is identical to the main line after 4.c3 Nf6 5.d3 d6 6.O-O.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Main line by transposition',
        summary: 'Castling, c3 and d3 were played in a different order; the plans are those of the main line.',
        transposesTo: 'italian.giuoco-piano.pianissimo',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'pian.castles-d5',
      name: 'Black strikes first: 5...O-O 6.O-O d5',
      kind: 'opponent-branch',
      moves: `${MAIN} O-O 6.O-O d5 7.exd5 Nxd5 8.Re1`,
      notes: {
        '6...d5': {
          text: 'Black uses the fact that White has not yet prepared d4 and opens the center at once. This is a principled try for equality.',
          arrows: ['d5e4:red'],
        },
        '7.exd5': {
          text: 'White exchanges so that e5 becomes the target. The d5-knight is centralized but can be attacked by White\'s pieces.',
        },
        '8.Re1': {
          text: 'The rook immediately hits e5, which is defended only by the c6-knight. Black has to spend time on its defence, while White prepares Nbd2-e4 or a4-a5 against the c5-bishop.',
          arrows: ['e1e5:red'],
          motifs: ['Pressure on a central pawn'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Open center, pressure on e5',
        summary: 'Black has active pieces, White has the e-file and targets on e5 and c5. A balanced position where White plays for small advantages.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-giuoco-piano'],
    },
    {
      id: 'pian.d5-transposition',
      name: 'Black strikes first: 5...d5',
      kind: 'opponent-branch',
      moves: `${MAIN} d5 6.exd5 Nxd5 7.O-O O-O`,
      notes: {
        '5...d5': {
          text: 'The same central break one move earlier, before castling.',
        },
        '7.O-O': {
          text: 'White castles before anything else. Grabbing on e5 is not possible, because the c6-knight defends it.',
        },
        '7...O-O': {
          text: 'This is the position from 5...O-O 6.O-O d5 7.exd5 Nxd5: a transposition inside the Pianissimo.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Same position as 5...O-O 6.O-O d5',
        summary: 'The plans with Re1 against e5 apply here as well.',
        transposesTo: 'italian.giuoco-piano.pianissimo',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'pian.h6',
      name: 'Black prevents Ng5 and Bg5: 6...h6',
      kind: 'opponent-branch',
      moves: `${MAIN} d6 6.O-O h6 7.Re1 O-O 8.Nbd2`,
      notes: {
        '6...h6': {
          text: 'A small but useful move: it takes g5 from White\'s knight and bishop, so Black can castle without worrying about pins or Ng5 jumps.',
          squares: ['g5:red'],
        },
        '7.Re1': { text: 'The standard rook move, defending e4 and freeing f1 for the knight.' },
        '8.Nbd2': {
          text: 'White starts the knight tour toward f1 and g3. Against ...h6, a later g3-knight jump to f5 hits the weakened kingside.',
          arrows: ['d2f1', 'f1g3'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Slow maneuvering',
        summary: 'Both sides keep the tension. White continues with Nf1-g3, h3 and Bb3, as in the main line.',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'pian.a6',
      name: 'Black prepares ...Ba7: 6...a6',
      kind: 'opponent-branch',
      moves: `${MAIN} d6 6.O-O a6 7.a4 Ba7 8.Re1 O-O 9.h3`,
      notes: {
        '6...a6': { text: 'Black makes room for the bishop on a7 before castling.' },
        '7.a4': {
          text: 'White gains queenside space and makes ...b5 harder to play. Later a4-a5 can fix Black\'s queenside pawns.',
          arrows: ['a4a5'],
          motifs: ['Queenside expansion'],
        },
        '9.h3': {
          text: 'Again h3 stops ...Bg4 and ...Ng4 before White starts the knight maneuver.',
          squares: ['g4:red'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Queenside space and a stable center',
        summary: 'White has gained space with a4 and will continue with Nbd2-f1-g3. The plans resemble the main line.',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'pian.a4-a5',
      name: 'Alternative plan: 7.a4 a5',
      kind: 'alternative',
      moves: `${MAIN} d6 6.O-O O-O 7.a4 a5 8.Re1 h6 9.Nbd2`,
      notes: {
        '7.a4': {
          text: 'Instead of Re1 first, White gains queenside space at once. It also prepares a4-a5, which would cut off the c5-bishop\'s retreat to b6.',
          arrows: ['a4a5'],
        },
        '7...a5': {
          text: 'Black blocks the a-pawn so the bishop keeps the b6 square. The b5 and b4 squares are now permanently weakened for both sides.',
          squares: ['b5', 'b4'],
        },
        '9.Nbd2': {
          text: 'With the queenside fixed, White returns to the standard knight tour Nbd2-f1-g3.',
          arrows: ['d2f1'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Fixed queenside, slow center',
        summary: 'A typical modern structure with a4 and ...a5. The knight tour and a later d4 remain White\'s main ideas.',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'pian.premature-ng5',
      name: 'Premature attack: 7.Ng5?!',
      kind: 'trap',
      moves: `${MAIN} d6 6.O-O O-O 7.Ng5 h6 8.Nxf7 Rxf7 9.Bxf7+ Kxf7`,
      roles: { '7.Ng5': 'mistake', '8.Nxf7': 'mistake' },
      notes: {
        '7.Ng5': {
          text: 'Moving the knight again to attack f7 looks natural, but after Black has castled f7 is defended by the rook, so there is no real threat.',
          warning: 'An attack on f7 only works when f7 is weak; here it only costs White time.',
          arrows: ['g5f7:orange'],
        },
        '7...h6': { text: 'Black simply asks the knight what it is doing. Retreating loses two tempi.' },
        '8.Nxf7': {
          text: 'The tempting sacrifice. White gets a rook and a pawn for two minor pieces.',
          warning: 'In the opening, two active minor pieces are usually worth more than a rook and pawn.',
        },
        '9...Kxf7': {
          text: 'Black has two minor pieces for a rook and a pawn, and White\'s attack is over: there are no more pieces ready to join it.',
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'The attack runs out',
        summary: 'White spent the opening on an attack that was not justified. Compare the main line, where White prepares with Re1, h3 and the knight tour first.',
      },
      engineChecks: [{ label: '9...Kxf7', claim: 'Black is better after the premature sacrifice.' }],
    },
  ],
}
