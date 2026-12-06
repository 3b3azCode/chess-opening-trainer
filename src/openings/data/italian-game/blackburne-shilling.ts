import type { VariationDefinition } from '../../opening.types.ts'

const BS = '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4'

/** Module H: 3...Nd4, a dubious move that sets a well-known trap. */
export const blackburneShilling: VariationDefinition = {
  id: 'italian.blackburne-shilling',
  parentId: null,
  name: 'Blackburne Shilling Gambit',
  aliases: [
    { name: 'Kostić Gambit', sourceId: 'wikipedia-blackburne-shilling' },
    { name: 'Blackburne-Kostić Gambit (lichess classification)', sourceId: 'lichess-chess-openings' },
  ],
  eco: 'C50',
  classificationName: 'Italian Game: Blackburne-Kostić Gambit',
  category: 'alternative-defenses',
  track: 'main',
  startMoves: BS,
  description:
    'Black moves the knight a second time and leaves e5 hanging. Taking it with 4.Nxe5? walks into a trap; the sound replies 4.Nxd4 and 4.O-O give White a clear advantage.',
  difficulty: 'beginner',
  styles: ['tactical'],
  strategicThemes: ['Punishing loss of time', 'Not grabbing pawns automatically'],
  tacticalThemes: ['Queen fork on g5', 'Smothered mate on f3', 'Bishop sacrifice on f7'],
  lines: [
    {
      id: 'bs.nxd4',
      name: 'Refutation: 4.Nxd4 exd4 5.O-O',
      kind: 'principal',
      moves: `${BS} 4.Nxd4 exd4 5.O-O Nf6 6.Re1 d6 7.c3 Be7 8.cxd4`,
      notes: {
        '3...Nd4': {
          text: 'The knight moves twice and leaves the e5 pawn without protection. It is a waste of time unless White grabs the pawn.',
          warning: 'The bait: 4.Nxe5? looks free but loses material to 4...Qg5.',
          squares: ['e5:orange'],
        },
        '4.Nxd4': {
          text: 'The cleanest answer: White trades off the knight that moved twice. Black\'s recapture leaves a pawn on d4 that White can attack immediately.',
        },
        '5.O-O': {
          text: 'White castles first. The d4 pawn cannot be defended for long, so there is no hurry: Re1 and c3 come next, and Black gets no counterplay against an uncastled king.',
          motifs: ['King safety'],
        },
        '5...Nf6': { text: 'Black develops and attacks the e4 pawn.', arrows: ['f6e4:red'] },
        '6.Re1': { text: 'The rook defends e4 and takes the half-open e-file.', arrows: ['e1e4'] },
        '7.c3': { text: 'Now White undermines the d4 pawn.', arrows: ['c3d4:red'] },
        '8.cxd4': {
          text: 'White wins the d4 pawn and has the ideal pawn center on d4 and e4, with the king already safe.',
          squares: ['d4', 'e4'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Extra pawn and center',
        summary: 'White is a pawn up with a strong center and a safe king. Black\'s 3...Nd4 only cost time.',
      },
      sources: ['wikipedia-blackburne-shilling'],
    },
    {
      id: 'bs.c3',
      name: 'Direct: 5.c3 d5 6.exd5 Qe7+',
      kind: 'alternative',
      moves: `${BS} 4.Nxd4 exd4 5.c3 d5 6.exd5 Qe7+ 7.Kf1`,
      roles: { '5.c3': 'alternative' },
      notes: {
        '5.c3': {
          text: 'White attacks the d4 pawn at once. It is playable, but castling first (5.O-O) avoids the queen check that follows.',
          arrows: ['c3d4:red'],
        },
        '5...d5': {
          text: 'Black counterattacks the bishop and the e4 pawn instead of defending d4.',
          arrows: ['d5c4:red'],
        },
        '6...Qe7+': { text: 'The queen checks to gain time; White\'s king will have to move.' },
        '7.Kf1': {
          text: 'The king steps aside; castling is lost, but White is a pawn up with a better structure and Black\'s queen is awkwardly placed on e7.',
          plan: 'Win the d4 pawn or play cxd4, then develop with d3, Nc3 and h3, and bring the king to safety with g3 and Kg2.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Pawn up, king displaced',
        summary: 'White has an extra pawn, but the king has lost the right to castle. Compare with 5.O-O, which avoids this.',
      },
      sources: ['wikipedia-blackburne-shilling'],
    },
    {
      id: 'bs.dxc3',
      name: 'After 5.c3: 5...dxc3',
      kind: 'alternative',
      moves: `${BS} 4.Nxd4 exd4 5.c3 dxc3 6.Nxc3 d6 7.d4`,
      roles: { '5.c3': 'alternative' },
      notes: {
        '5...dxc3': { text: 'Black wins a pawn back but helps White develop.' },
        '6.Nxc3': { text: 'White recaptures with a developing move, gaining a clear lead in development.' },
        '7.d4': {
          text: 'White builds the ideal center: pawns on e4 and d4, bishop on c4, knight on c3. The initiative is White\'s.',
          squares: ['e4', 'd4'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Strong center',
        summary: 'Material is level, but White is far ahead in development and owns the center.',
      },
      sources: ['wikipedia-blackburne-shilling'],
    },
    {
      id: 'bs.bc5',
      name: 'After 5.c3: 5...Bc5? 6.Bxf7+',
      kind: 'alternative',
      moves: `${BS} 4.Nxd4 exd4 5.c3 Bc5 6.Bxf7+ Kxf7 7.Qh5+ g6 8.Qxc5`,
      roles: { '5.c3': 'alternative', '5...Bc5': 'mistake' },
      notes: {
        '5...Bc5': {
          text: 'Defending d4 with the bishop leaves it undefended on c5.',
          warning: 'Loose pieces invite double attacks.',
        },
        '6.Bxf7+': {
          text: 'The bishop sacrifice pulls the king to f7, so the queen can check on h5 and then take the loose c5-bishop.',
          motifs: ['Decoy', 'Loose piece'],
        },
        '7.Qh5+': {
          text: 'The check forks the king and the c5-bishop.',
          arrows: ['h5f7:red', 'h5c5:red'],
        },
        '8.Qxc5': { text: 'White has won back the piece and is a pawn up, and Black\'s king has lost the right to castle.' },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'White wins a pawn',
        summary: 'The bishop sacrifice on f7 followed by a queen fork is a pattern worth remembering.',
      },
      engineChecks: [{ label: '8.Qxc5', claim: 'White is a pawn up with the better position.' }],
      sources: ['wikipedia-blackburne-shilling'],
    },
    {
      id: 'bs.castle',
      name: 'Sound alternative: 4.O-O',
      kind: 'alternative',
      moves: `${BS} 4.O-O d6 5.Nxd4 exd4 6.c3`,
      notes: {
        '4.O-O': {
          text: 'Simply castling ignores the bait. If Black now defends with ...d6, White can still trade on d4 and attack the pawn.',
        },
        '6.c3': {
          text: 'As in the main line, the d4 pawn is attacked at once. White has the better position.',
          arrows: ['c3d4:red'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'White is better',
        summary: 'White is ahead in development and will open the center with cxd4 and d4.',
      },
      sources: ['wikipedia-blackburne-shilling'],
    },
    {
      id: 'bs.trap',
      name: 'The trap: 4.Nxe5? Qg5 5.Nxf7??',
      kind: 'trap',
      moves: `${BS} 4.Nxe5 Qg5 5.Nxf7 Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3#`,
      roles: {
        '4.Nxe5': 'mistake',
        '4...Qg5': 'refutation',
        '5.Nxf7': 'mistake',
        '5...Qxg2': 'refutation',
        '7...Nf3#': 'refutation',
      },
      notes: {
        '4.Nxe5': {
          text: 'The knight grabs the pawn, but it is now on a square where the queen can attack it together with g2.',
          warning: 'This is exactly what Black was hoping for.',
        },
        '4...Qg5': {
          text: 'The queen attacks the e5-knight and the g2 pawn at the same time. Behind g2 stands the rook on h1.',
          arrows: ['g5e5:red', 'g5g2:red'],
          motifs: ['Double attack'],
        },
        '5.Nxf7': {
          text: 'Forking queen and rook looks strong, but it ignores Black\'s threat against g2.',
          warning: 'The right try is 5.Bxf7+, which gives White two pawns and an attack for the piece.',
        },
        '5...Qxg2': {
          text: 'The queen takes g2 and attacks the h1-rook.',
          arrows: ['g2h1:red'],
        },
        '7.Be2': { text: 'The only way to block the check, but it takes away the king\'s last free square.' },
        '7...Nf3#': {
          text: 'Smothered mate: the knight gives check, and the king is surrounded by its own pieces.',
          motifs: ['Smothered mate'],
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'Checkmate',
        summary: 'This is the trap the opening is named for. Never grab the e5 pawn automatically after 3...Nd4.',
      },
      sources: ['wikipedia-blackburne-shilling'],
    },
    {
      id: 'bs.trap-bxf7',
      name: 'After 4.Nxe5? Qg5: the best try 5.Bxf7+',
      kind: 'trap',
      moves: `${BS} 4.Nxe5 Qg5 5.Bxf7+ Ke7 6.O-O Qxe5 7.Bxg8 Rxg8 8.c3`,
      roles: { '4.Nxe5': 'mistake', '4...Qg5': 'refutation', '5.Bxf7+': 'illustrative' },
      notes: {
        '5.Bxf7+': {
          text: 'If White has already taken on e5, this is the way to limit the damage: the bishop gives check, so White gains time to castle before losing the knight.',
        },
        '8.c3': {
          text: 'White has two pawns for the piece and will build a center with d4, while Black\'s king is stuck on e7.',
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'Damage control',
        summary: 'White has two pawns and the initiative for the piece. Still, 4.Nxd4 or 4.O-O wins a pawn with no risk at all.',
      },
      engineChecks: [{ label: '8.c3', claim: 'White has compensation for the piece.' }],
      sources: ['wikipedia-blackburne-shilling'],
    },
  ],
}
