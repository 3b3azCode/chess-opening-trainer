import type { VariationDefinition } from '../../opening.types.ts'

/** Module A: how White reaches the Italian Game, and what to do when Black deviates first. */
export const fundamentals: VariationDefinition = {
  id: 'italian.fundamentals',
  parentId: null,
  name: 'Italian Game Fundamentals',
  category: 'fundamentals',
  track: 'main',
  startMoves: '',
  description:
    'The three moves that define the Italian Game, why each one is played, and how to react when Black leaves the usual path before 3.Bc4.',
  difficulty: 'beginner',
  styles: ['classical'],
  strategicThemes: ['Central control with e4', 'Development toward the center', 'Pressure on f7', 'Early castling'],
  tacticalThemes: ['Bishop and knight against f7', 'Punishing early pawn weaknesses'],
  lines: [
    {
      id: 'fund.main',
      name: 'Reaching the Italian Game',
      kind: 'principal',
      moves: '1.e4 e5 2.Nf3 Nc6 3.Bc4',
      notes: {
        '1.e4': {
          text: 'The king pawn takes space in the center at once and opens two diagonals: one for the queen and one for the f1-bishop, which is the piece that will define the Italian Game.',
          plan: 'Develop the kingside pieces quickly so White can castle within a few moves.',
          arrows: ['e4d5', 'e4f5', 'f1c4'],
          motifs: ['Central control', 'Opening lines for development'],
        },
        '1...e5': {
          text: 'Black answers symmetrically, claiming the same central squares and freeing the f8-bishop and the queen.',
          squares: ['e5:red', 'e4'],
        },
        '2.Nf3': {
          text: 'The knight develops with a threat: the e5 pawn is attacked and is not yet defended. It also covers d4 and prepares kingside castling.',
          threat: 'Nxe5, winning a central pawn.',
          arrows: ['f3e5:red', 'f3d4'],
          motifs: ['Developing with tempo'],
        },
        '2...Nc6': {
          text: 'The most natural defence of e5: the knight protects the pawn and also watches d4, the square White would like to use for a later central push.',
          arrows: ['c6e5', 'c6d4'],
        },
        '3.Bc4': {
          text: 'The Italian bishop goes to its most active diagonal. From c4 it aims at f7, the one square near Black\'s king that only the king defends, and it keeps an eye on d5, so Black cannot easily free the game with ...d5.',
          plan: 'Castle next, then choose between the quiet c3 + d3 setup and an earlier d4 depending on Black\'s third move.',
          arrows: ['c4f7:red', 'c4d5'],
          squares: ['f7:red'],
          motifs: ['Pressure on f7', 'Control of d5'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Italian Game position',
        summary:
          'White has a pawn in the center and two minor pieces developed toward it, and is one move away from castling. Black\'s third move decides which branch of the repertoire follows: 3...Bc5, 3...Nf6, 3...Be7, 3...Nd4 or a rarer reply.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-italian-game'],
    },
    {
      id: 'fund.philidor',
      name: 'Early deviation: 2...d6 (Philidor Defense)',
      kind: 'opponent-branch',
      moves: '1.e4 e5 2.Nf3 d6 3.d4',
      notes: {
        '2...d6': {
          text: 'Black defends e5 with a pawn instead of a knight. This is solid but passive: the f8-bishop is now hemmed in behind the d6 and e5 pawns.',
          warning: 'The Italian setup with Bc4 is not the most testing answer here, because Black has not committed the knight to c6.',
        },
        '3.d4': {
          text: 'With Black\'s pieces still undeveloped, White challenges e5 immediately and takes the larger share of the center.',
          plan: 'Develop with Nc3, Bc4 or Be2 and castle; the game is now a Philidor Defense, not an Italian Game.',
          arrows: ['d4e5:red'],
        },
      },
      endpoint: {
        kind: 'outside-repertoire',
        title: 'Philidor Defense',
        summary:
          'The game has left the Italian Game before 3.Bc4. This repertoire stops here: it only shows the principled central reply 3.d4.',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'fund.petrov',
      name: 'Early deviation: 2...Nf6 (Petrov\'s Defense)',
      kind: 'opponent-branch',
      moves: '1.e4 e5 2.Nf3 Nf6',
      notes: {
        '2...Nf6': {
          text: 'Black counterattacks e4 instead of defending e5. Without a black knight on c6 there is no Italian Game: the position calls for a different opening plan.',
          arrows: ['f6e4:red'],
        },
      },
      endpoint: {
        kind: 'outside-repertoire',
        title: 'Petrov\'s Defense',
        summary: 'Black avoided 2...Nc6, so the Italian Game cannot arise. This repertoire does not cover the Petrov.',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'fund.damiano',
      name: 'Instructive mistake: 2...f6? (Damiano Defense)',
      kind: 'trap',
      moves: '1.e4 e5 2.Nf3 f6 3.Nxe5 fxe5 4.Qh5+ g6 5.Qxe5+ Qe7 6.Qxh8',
      roles: {
        '2...f6': 'mistake',
        '3.Nxe5': 'refutation',
        '3...fxe5': 'mistake',
        '4.Qh5+': 'refutation',
      },
      notes: {
        '2...f6': {
          text: 'Defending e5 with the f-pawn takes the best square from the g8-knight and, worse, opens the e8-h5 diagonal to Black\'s king.',
          warning: 'Weakening the pawns in front of the king this early is the kind of mistake the Italian Game\'s f7 pressure is designed to punish.',
          squares: ['f6:red'],
        },
        '3.Nxe5': {
          text: 'The knight takes the pawn anyway. If Black accepts the piece, the queen check on h5 arrives with devastating effect.',
          threat: '4.Qh5+ against the exposed king.',
          arrows: ['d1h5:red'],
        },
        '4.Qh5+': {
          text: 'Because the f-pawn has moved, the queen checks along h5-e8. Every reply loses material or leads to a king hunt.',
          arrows: ['h5e8:red'],
        },
        '5.Qxe5+': {
          text: 'The queen recaptures with check and at the same time attacks the h8-rook along the long diagonal. Black can only parry the check.',
          arrows: ['e5h8:red', 'e5e8:red'],
          motifs: ['Fork'],
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'Rook won',
        summary: 'White has won a full rook for a knight. The lesson: weakening f7 or the e8-h5 diagonal early is punished by direct piece play.',
      },
      engineChecks: [{ label: '6.Qxh8', claim: 'White is winning after the rook is captured.' }],
      sources: ['lichess-chess-openings'],
    },
  ],
}
