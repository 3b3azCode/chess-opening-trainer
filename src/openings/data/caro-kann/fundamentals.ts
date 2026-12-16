import type { VariationDefinition } from '../../opening.types.ts'

/** Module A: how Black reaches the Caro-Kann and the idea behind ...c6 and ...d5. */
export const caroFundamentals: VariationDefinition = {
  id: 'caro.fundamentals',
  parentId: null,
  name: 'Caro-Kann Fundamentals',
  category: 'fundamentals',
  track: 'main',
  startMoves: '',
  description:
    'The two moves that define the Caro-Kann Defense, why Black prepares ...d5 with ...c6, and the three ways White can answer the attack on e4.',
  difficulty: 'beginner',
  styles: ['solid', 'positional'],
  strategicThemes: ['Challenging e4 with ...d5', 'Keeping a pawn in the center', 'Developing the c8-bishop before ...e6'],
  tacticalThemes: ['Pressure on e4'],
  lines: [
    {
      id: 'ck.fund.main',
      name: 'Reaching the Caro-Kann',
      kind: 'principal',
      moves: '1.e4 c6 2.d4 d5',
      notes: {
        '1.e4': {
          text: 'White takes space in the center and opens lines for the queen and the f1-bishop. The Caro-Kann is one of Black\'s answers to this move.',
        },
        '1...c6': {
          text: 'A quiet move with a clear purpose: it prepares ...d5. If White later exchanges on d5, Black can recapture with the c-pawn and still keep a pawn in the center.',
          plan: 'Play ...d5 next and attack the e4 pawn.',
          arrows: ['c6d5'],
          motifs: ['Preparing a central break'],
        },
        '2.d4': {
          text: 'White uses the free move to build the ideal center with pawns on e4 and d4.',
          squares: ['e4', 'd4'],
        },
        '2...d5': {
          text: 'Black attacks e4 at once. Unlike the French Defense (...e6 and ...d5), the c8-bishop is not locked in behind the e6 pawn, so it can still come out to f5 or g4.',
          plan: 'White must now decide what to do with e4: defend it, push it, or exchange it.',
          arrows: ['d5e4:red', 'c8f5'],
          motifs: ['Counterattacking the center'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Caro-Kann position',
        summary:
          'Black has challenged White\'s center with pawns on c6 and d5. White chooses the branch: 3.Nc3 or 3.Nd2 (the Classical lines), 3.e5 (the Advance Variation) or 3.exd5 (the Exchange lines).',
      },
      sources: ['lichess-chess-openings', 'lichess-masters', 'wikipedia-caro-kann'],
    },
    {
      id: 'ck.fund.nd2',
      name: '3.Nd2: the same Classical position by another route',
      kind: 'opponent-branch',
      moves: '1.e4 c6 2.d4 d5 3.Nd2 dxe4 4.Nxe4 Bf5',
      notes: {
        '3.Nd2': {
          text: 'The knight defends e4 from d2 instead of c3. It keeps the c-pawn free to move and avoids a pin with ...Bb4 in some lines.',
        },
        '3...dxe4': {
          text: 'Black answers exactly as against 3.Nc3: the d-pawn takes on e4, and the bishop can come out next.',
        },
        '4.Nxe4': {
          text: 'The knight recaptures. The position is now the same as after 3.Nc3 dxe4 4.Nxe4: the knight on e4 came from b1 either way.',
          squares: ['e4'],
        },
        '4...Bf5': {
          text: 'The Classical move, with the same ideas as after 3.Nc3: the bishop develops outside the pawn chain and attacks the e4 knight.',
          arrows: ['f5e4:red'],
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Into the Classical Variation',
        summary: 'This move order reaches the Classical Variation. Continue with its main line: 5.Ng3 Bg6 6.h4 h6.',
        transposesTo: 'caro.classical',
      },
      sources: ['lichess-chess-openings', 'lichess-masters'],
    },
    {
      id: 'ck.fund.nc3-d4',
      name: '2.Nc3 d5 3.d4: back to the Classical',
      kind: 'opponent-branch',
      moves: '1.e4 c6 2.Nc3 d5 3.d4 dxe4 4.Nxe4 Bf5',
      notes: {
        '3.d4': {
          text: 'With d4 the game reaches the usual Caro-Kann position.',
        },
        '3...dxe4': {
          text: 'Black takes on e4, as in the Classical Variation.',
        },
        '4.Nxe4': {
          text: 'The knight recaptures.',
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Classical Variation',
        summary: 'The game has transposed to the Classical Variation.',
        transposesTo: 'caro.classical',
      },
      sources: ['lichess-masters'],
    },
    {
      id: 'ck.fund.trap-nd6',
      name: 'Trap to avoid: 4...Nd7 5.Qe2 Ngf6?? 6.Nd6#',
      kind: 'trap',
      moves: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nd7 5.Qe2 Ngf6 6.Nd6#',
      roles: { '5...Ngf6': 'mistake', '6.Nd6#': 'refutation' },
      notes: {
        '4...Nd7': {
          text: 'A different fourth move from our 4...Bf5. It is a good move in itself, but this trap is why the next move matters.',
        },
        '5.Qe2': {
          text: 'The queen stands on the e-file, in line with the e7 pawn and the king on e8. The e7 pawn is now pinned, so it no longer guards d6.',
          arrows: ['e2e8:red'],
          squares: ['d6:red'],
        },
        '5...Ngf6': {
          text: 'The most natural developing move, and a blunder. The king on e8 has no free square: d7 is taken by the knight, and d6 is guarded only by the pinned e7 pawn.',
          warning: 'Against 5.Qe2 the usual move is 5...Ndf6: the d7 knight leaves, so the king keeps d7 as an escape square.',
        },
        '6.Nd6#': {
          text: 'Smothered mate: the knight checks from d6, the e7 pawn cannot take because of the pin, and the king is boxed in by its own pieces.',
          motifs: ['Smothered mate'],
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'Checkmate in six moves',
        summary: 'Remember the pattern: when a queen sits on the e-file behind your e7 pawn, d6 is not protected. In our repertoire 4...Bf5 avoids the whole problem.',
      },
    },
  ],
}
