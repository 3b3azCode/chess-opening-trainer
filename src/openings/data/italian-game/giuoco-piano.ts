import type { VariationDefinition } from '../../opening.types.ts'

const GP = '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5'

/** Grouping variation for 3...Bc5; its children hold the lines. */
export const giuocoPiano: VariationDefinition = {
  id: 'italian.giuoco-piano',
  parentId: null,
  name: 'Giuoco Piano',
  eco: 'C50',
  classificationName: 'Italian Game: Giuoco Piano',
  category: 'classical',
  track: 'main',
  startMoves: GP,
  description:
    'Black mirrors White\'s bishop with 3...Bc5, aiming at f2. White chooses between the slow c3 + d3 build-up (Giuoco Pianissimo), the classical c3 + d4 central strike, and the Evans Gambit.',
  difficulty: 'beginner',
  styles: ['classical', 'positional'],
  strategicThemes: ['Preparing d4 with c3', 'The fight for d4', 'Bishops aiming at f7 and f2'],
  tacticalThemes: ['Checks on b4 after d4', 'Pins against the king'],
  lines: [],
}

/** Module B: 4.c3 followed by d4, the classical central plan. */
export const giuocoPianoClassical: VariationDefinition = {
  id: 'italian.giuoco-piano.classical',
  parentId: 'italian.giuoco-piano',
  name: 'Classical Variation: 4.c3 and d4',
  eco: 'C53',
  classificationName: 'Italian Game: Classical Variation',
  category: 'classical',
  track: 'aggressive',
  startMoves: `${GP} 4.c3`,
  description:
    'White prepares d4 with c3 and opens the center at once. After 4...Nf6 5.d4 exd4 6.cxd4 Bb4+ the main line trades dark-squared bishops and reaches an open position where White\'s pieces are active and Black\'s position is solid.',
  difficulty: 'intermediate',
  styles: ['classical', 'tactical'],
  strategicThemes: ['Building a pawn center with c3 and d4', 'The isolated d-pawn after exchanges', 'Development before opening lines'],
  tacticalThemes: ['The ...Bb4+ check', 'Counterattacks against e4', 'Greco\'s trap after 7.Nc3'],
  lines: [
    {
      id: 'gp.classical.main',
      name: 'Main line: 7.Bd2 Bxd2+ 8.Nbxd2 d5',
      kind: 'principal',
      moves: `${GP} 4.c3 Nf6 5.d4 exd4 6.cxd4 Bb4+ 7.Bd2 Bxd2+ 8.Nbxd2 d5 9.exd5 Nxd5 10.Qb3 Nce7 11.O-O O-O 12.Rfe1 c6`,
      notes: {
        '3...Bc5': {
          text: 'Black develops the bishop to its most active square, mirroring White. From c5 it eyes f2 and, importantly, controls d4, the square White wants for a pawn.',
          arrows: ['c5f2:red', 'c5d4'],
        },
        '4.c3': {
          text: 'A pawn move with a clear purpose: c3 supports d4, so White can build a two-pawn center without allowing ...Nxd4. It also gives the queen a route to b3, where it adds pressure on f7 together with the bishop.',
          plan: 'Play d4 next move, gaining space with tempo on the c5-bishop.',
          arrows: ['c3d4', 'd2d4'],
          motifs: ['Preparing a pawn break'],
        },
        '4...Nf6': {
          text: 'Black develops and counterattacks e4, so White must decide at once how to protect or use that pawn.',
          arrows: ['f6e4:red'],
        },
        '5.d4': {
          text: 'The classical strike. The pawn attacks the c5-bishop and the e5 pawn at the same time and opens the c1-bishop. Black cannot keep the tension for long.',
          threat: 'dxe5 hitting the f6-knight, or d5 hitting the c6-knight.',
          arrows: ['d4e5:red', 'd4c5:red'],
        },
        '5...exd4': {
          text: 'Black must take: the bishop cannot stay attacked, and retreating it would let White build an unchallenged center.',
        },
        '6.cxd4': {
          text: 'White recaptures toward the center and now has the ideal pawn pair on e4 and d4. The price: the a5-e1 diagonal is open, and Black will check on b4.',
          squares: ['e4', 'd4'],
        },
        '6...Bb4+': {
          text: 'The bishop checks to gain time and to create a pin against White\'s king. Retreating to b6 instead would allow 7.e5, driving the knight back.',
          arrows: ['b4e1:red'],
        },
        '7.Bd2': {
          text: 'The safest block. White offers the trade of bishops and keeps castling rights, at the cost of giving up some of the attacking potential of 7.Nc3.',
          plan: 'Recapture with the b1-knight, then castle and use the open lines.',
          arrows: ['d2b4'],
        },
        '8...d5': {
          text: 'The key equalizing idea: Black strikes at e4 before White can complete development and castle. If White ignored it, Black would win the e4 pawn or exchange White\'s strong center.',
          arrows: ['d5e4:red'],
          motifs: ['Counterattacking the center'],
        },
        '9.exd5': {
          text: 'White exchanges and is left with an isolated d4 pawn. In return, White\'s pieces get open lines: the e-file for the rooks and the a2-g8 diagonal for the bishop.',
          squares: ['d4:orange'],
        },
        '10.Qb3': {
          text: 'The queen joins the bishop on the a2-g8 diagonal and attacks the d5-knight a second time. Black has to spend a move defending it.',
          arrows: ['b3d5:red', 'c4d5:red'],
        },
        '10...Nce7': {
          text: 'The c6-knight retreats to e7 to protect the d5-knight a second time, so Black keeps a firm grip on d5.',
        },
        '12.Rfe1': {
          text: 'With both sides castled, White puts the king rook on the open e-file, adding pressure on e7 and preparing outposts on e5 for a knight.',
          plan: 'Bring the knights to e4 or e5, put a rook on c1, and use the activity before Black\'s solid structure consolidates.',
          arrows: ['e1e7'],
        },
        '12...c6': {
          text: 'Black fixes the d5 square for the knight and blunts White\'s light-squared bishop. The position is balanced: White is more active, Black has no weaknesses except the need to watch d5 and f7.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Isolated d-pawn middlegame',
        summary:
          'Development is complete for both sides. White plays with active pieces against the d5 square and the kingside; Black aims to blockade d5 and later pressure the isolated d4 pawn.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-giuoco-piano'],
    },
    {
      id: 'gp.classical.krause',
      name: 'Black grabs a pawn: 7...Nxe4 (Krause Variation)',
      kind: 'opponent-branch',
      moves: `${GP} 4.c3 Nf6 5.d4 exd4 6.cxd4 Bb4+ 7.Bd2 Nxe4 8.Bxb4 Nxb4 9.Bxf7+ Kxf7 10.Qb3+ d5 11.Ne5+ Kf6 12.f3`,
      notes: {
        '7...Nxe4': {
          text: 'Instead of trading on d2, Black takes the e4 pawn and attacks the bishop. It is greedy: Black\'s king stays in the center while White can open lines toward it.',
          warning: 'The knight now attacks the d2-bishop a second time, so White must act at once: the answer is to trade on b4 and sacrifice on f7.',
        },
        '9.Bxf7+': {
          text: 'The bishop sacrifice draws the king out. White gives up the piece to land a queen check on b3 that also hits the loose b4-knight.',
          arrows: ['c4f7:red'],
          motifs: ['Decoy sacrifice', 'Exposed king'],
        },
        '10.Qb3+': {
          text: 'The queen checks and attacks the b4-knight at the same time.',
          arrows: ['b3f7:red', 'b3b4:red'],
          motifs: ['Double attack'],
        },
        '11.Ne5+': {
          text: 'The knight jumps in with check, keeping the black king in the open and supporting f7.',
        },
        '12.f3': {
          text: 'White hits the e4-knight, the defender of the black king\'s shelter. Black\'s king on f6 is badly placed, and White\'s plan is to open more lines with g4 or by bringing a rook to the e-file.',
          arrows: ['f3e4:red'],
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Black\'s king is exposed',
        summary:
          'White has returned the material and attacks the king on f6. The line is sharp: study the recorded engine check below before relying on it in your own games.',
      },
      engineChecks: [{ label: '12.f3', claim: 'White has good play for the material against the exposed king.' }],
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'gp.classical.bb6',
      name: 'Mistake: 6...Bb6? 7.e5',
      kind: 'opponent-branch',
      moves: `${GP} 4.c3 Nf6 5.d4 exd4 6.cxd4 Bb6 7.e5`,
      roles: { '6...Bb6': 'mistake' },
      notes: {
        '6...Bb6': {
          text: 'Retreating without the check gives White a free move to push the center forward.',
          warning: 'Without ...Bb4+ or ...d5, Black\'s f6-knight has no good square once e5 arrives.',
        },
        '7.e5': {
          text: 'The pawn gains space with tempo against the f6-knight. Its best squares (e4, d5) are covered or unstable, so Black loses time while White\'s center keeps growing.',
          arrows: ['e5f6:red'],
          motifs: ['Space with tempo'],
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'The knight is pushed back',
        summary: 'White\'s pawn center dominates and Black must spend more moves relocating the knight.',
      },
      engineChecks: [{ label: '7.e5', claim: 'White is better after 7.e5.' }],
      sources: ['wikipedia-giuoco-piano'],
    },
    {
      id: 'gp.classical.d6',
      name: 'Black keeps e5: 4...d6',
      kind: 'opponent-branch',
      moves: `${GP} 4.c3 d6 5.d4 exd4 6.cxd4 Bb6 7.Nc3`,
      notes: {
        '4...d6': {
          text: 'Black supports e5 with a pawn and delays ...Nf6, which avoids the immediate tactics of the main line but makes Black\'s position more passive.',
        },
        '5.d4': { text: 'White plays the planned central break anyway: c3 has already prepared it.' },
        '7.Nc3': {
          text: 'With the ideal e4 + d4 center, White simply develops. There is no ...Bb4+ resource here because Black\'s bishop already went to b6.',
          plan: 'Castle, then use the space advantage (h3 to stop ...Bg4, Be3, and later d5 or e5 when it gains something).',
          squares: ['e4', 'd4'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Big pawn center',
        summary: 'White keeps a full pawn center and a lead in space. Black will try to undermine it with ...Bg4 and ...Nf6.',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'gp.classical.qe7',
      name: 'Black holds the center: 4...Qe7',
      kind: 'opponent-branch',
      moves: `${GP} 4.c3 Qe7 5.d4 Bb6 6.O-O d6 7.a4 a6 8.h3 Nf6 9.Re1`,
      notes: {
        '4...Qe7': {
          text: 'The queen defends e5 so that Black can keep a pawn there after d4. It is solid, but the queen takes e7 from the g8-knight and Black\'s development is slower.',
        },
        '6.O-O': {
          text: 'White does not need to resolve the center: Black cannot win the d4 pawn, so castling first is useful.',
        },
        '7.a4': {
          text: 'A typical idea when the bishop sits on b6: the a-pawn threatens a5, trapping or chasing the bishop. Black answers with ...a6 to keep a retreat on a7.',
          arrows: ['a4a5:red'],
        },
        '8.h3': {
          text: 'A useful waiting move: it stops ...Bg4, which would pin the f3-knight and add pressure on d4.',
          squares: ['g4:red'],
        },
        '9.Re1': {
          text: 'The rook supports e4 so that White can later choose between d5 and dxe5 at the most favourable moment.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Strong center, flexible plans',
        summary: 'White is fully developed around a stable center; plans include Na3-c2 or Nbd2 and a timely d5.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-giuoco-piano'],
    },
    {
      id: 'gp.classical.e5',
      name: 'Alternative: 6.e5 (Modern Line)',
      kind: 'alternative',
      moves: `${GP} 4.c3 Nf6 5.d4 exd4 6.e5 d5 7.Bb5 Ne4 8.cxd4 Bb4+ 9.Bd2 Nxd2 10.Nbxd2 O-O`,
      notes: {
        '6.e5': {
          text: 'Instead of recapturing on d4, White first kicks the knight. This avoids the main-line simplifications and keeps more tension.',
          arrows: ['e5f6:red'],
        },
        '6...d5': {
          text: 'The best reply: Black hits the c4-bishop and gives the knight the e4 square.',
          arrows: ['d5c4:red'],
        },
        '7.Bb5': {
          text: 'The bishop pins the c6-knight to the king, so the knight cannot recapture if White takes on d4 next.',
          arrows: ['b5c6'],
        },
        '10...O-O': {
          text: 'Both kings are safe and minor pieces have been traded. White has more space thanks to the e5 pawn; Black will try to challenge it with ...f6.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Space against counterplay',
        summary: 'White\'s e5 pawn gives a space advantage; Black has a solid d5 pawn and the ...f6 break. Sharper theory continues from here.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-giuoco-piano'],
    },
    {
      id: 'gp.classical.greco-gambit',
      name: 'Alternative: 7.Nc3 (Greco\'s gambit)',
      kind: 'alternative',
      moves: `${GP} 4.c3 Nf6 5.d4 exd4 6.cxd4 Bb4+ 7.Nc3 Nxe4 8.O-O`,
      notes: {
        '7.Nc3': {
          text: 'White blocks with the knight and offers the e4 pawn for fast development. This is the historical gambit line; it leads to very sharp play.',
          warning: 'Black has reliable defences (8...Bxc3 and 8...Nxc3 9.bxc3 d5), so this is a choice for players who know the theory.',
        },
        '8.O-O': {
          text: 'White castles and leaves the c3-knight attacked twice. The point is that taking material opens lines for White\'s rook and bishop.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Gambit position',
        summary:
          'Black chooses between 8...Bxc3 (after 9.d5 the Møller Attack) and 8...Nxc3 9.bxc3 d5. Both are deep theory and are not covered further by this repertoire.',
      },
      sources: ['wikipedia-giuoco-piano', 'lichess-chess-openings'],
    },
    {
      id: 'gp.classical.greco-trap',
      name: 'Greco\'s trap: 9...Bxc3?',
      kind: 'trap',
      moves: `${GP} 4.c3 Nf6 5.d4 exd4 6.cxd4 Bb4+ 7.Nc3 Nxe4 8.O-O Nxc3 9.bxc3 Bxc3 10.Qb3 Bxa1 11.Bxf7+ Kf8 12.Bg5 Ne7 13.Ne5 Bxd4 14.Bg6 d5 15.Qf3+ Bf5 16.Bxf5 Bxe5 17.Be6+ Bf6 18.Bxf6 gxf6 19.Qxf6+ Ke8 20.Qf7#`,
      roles: { '9...Bxc3': 'mistake', '10.Qb3': 'refutation' },
      notes: {
        '9...Bxc3': {
          text: 'Black grabs a second pawn and attacks the a1-rook. It looks like a big material gain, but Black\'s king is still in the center with f7 under fire.',
          warning: 'Greed with the king uncastled: the d5 push (9...d5) was necessary to block the c4-bishop.',
        },
        '10.Qb3': {
          text: 'White ignores the rook. The queen and bishop now aim at f7, and the queen also attacks the c3-bishop.',
          arrows: ['b3f7:red', 'c4f7:red'],
        },
        '11.Bxf7+': {
          text: 'The bishop breaks into f7 with check. Black\'s king cannot castle any more and is driven to f8.',
        },
        '12.Bg5': {
          text: 'Another piece joins the attack, pinning nothing yet but controlling e7 and d8 so the black king has no escape squares.',
        },
        '13.Ne5': {
          text: 'The knight eyes f7 and g6 and clears f3, so the queen can join the attack with check later.',
        },
        '20.Qf7#': { text: 'Mate: every escape square of the black king is covered. Black\'s extra rook never moved.' },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'Checkmate',
        summary: 'Black collected material while the king stayed in the center. The lesson for White: in the 7.Nc3 gambit, open lines are worth more than pawns.',
      },
      sources: ['wikipedia-giuoco-piano'],
    },
  ],
}
