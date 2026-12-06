import type { VariationDefinition } from '../../opening.types.ts'

const TK = '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6'

/** Grouping variation for 3...Nf6. */
export const twoKnights: VariationDefinition = {
  id: 'italian.two-knights',
  parentId: null,
  name: 'Two Knights Defense',
  eco: 'C55',
  classificationName: 'Italian Game: Two Knights Defense',
  category: 'positional',
  track: 'main',
  startMoves: TK,
  description:
    'Black develops the second knight and attacks e4 at once. White chooses between the positional 4.d3, which protects e4 and leads to slow Italian structures, and the aggressive 4.Ng5, which attacks f7 immediately.',
  difficulty: 'intermediate',
  styles: ['positional', 'aggressive'],
  strategicThemes: ['Protecting e4 with d3', 'Choosing between slow and sharp play'],
  tacticalThemes: ['The weak f7 square', 'Counterattacks against e4'],
  lines: [],
}

/** Module D, positional path: 4.d3. */
export const twoKnightsQuiet: VariationDefinition = {
  id: 'italian.two-knights.quiet',
  parentId: 'italian.two-knights',
  name: 'Quiet System: 4.d3',
  aliases: [{ name: 'Modern Bishop\'s Opening (lichess classification)', sourceId: 'lichess-chess-openings' }],
  eco: 'C55',
  classificationName: 'Italian Game: Two Knights Defense, Modern Bishop\'s Opening',
  category: 'positional',
  track: 'main',
  startMoves: `${TK} 4.d3`,
  description:
    'White simply protects e4 and keeps the game in calm Italian waters. Many lines transpose to the Giuoco Pianissimo; others give Ruy-Lopez-like structures with ...Be7.',
  difficulty: 'beginner',
  styles: ['positional', 'solid'],
  strategicThemes: ['Solid center with d3', 'Transposing to the Giuoco Pianissimo', 'c3 and Re1 before d4'],
  tacticalThemes: ['Ng5 ideas when Black allows them'],
  lines: [
    {
      id: 'tk.quiet.be7',
      name: 'Main line: 4...Be7',
      kind: 'principal',
      moves: `${TK} 4.d3 Be7 5.O-O O-O 6.Re1 d6 7.c3`,
      notes: {
        '3...Nf6': {
          text: 'Black develops with a counterattack on e4. It is more active than 3...Bc5 but it allows 4.Ng5, so White now chooses the character of the game.',
          arrows: ['f6e4:red'],
        },
        '4.d3': {
          text: 'The calm answer: the pawn protects e4, so White does not have to worry about ...Nxe4 tricks and can develop normally. It also opens the c1-bishop\'s diagonal.',
          plan: 'Castle, then c3, Re1 and the slow plans of the Giuoco Pianissimo.',
          arrows: ['d3e4'],
        },
        '4...Be7': {
          text: 'A modest square for the bishop. Black aims for a solid setup with ...d6 and ...O-O and avoids the pin and transpositions that come after ...Bc5.',
        },
        '5.O-O': {
          text: 'White castles first. With ...O-O coming, an Ng5 attack would only hit a well-defended f7, so development comes before any attack.',
        },
        '6.Re1': {
          text: 'The rook supports e4 and frees f1 for the knight tour Nbd2-f1-g3, exactly as in the Giuoco Pianissimo.',
          arrows: ['e1e4'],
        },
        '7.c3': {
          text: 'White prepares d4. It also prepares a safe home for the bishop: if Black plays ...Na5 to hit it, the bishop can retreat to b3 and later to c2.',
          plan: 'Nbd2-f1-g3, h3, Bb3 and a timely d4.',
          arrows: ['c3d4'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Slow Italian structure',
        summary: 'White has a solid center and easy development. The plans are those of the Giuoco Pianissimo, with Black\'s bishop on e7 instead of c5.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-two-knights'],
    },
    {
      id: 'tk.quiet.bc5',
      name: 'Transposition: 4...Bc5 5.c3',
      kind: 'opponent-branch',
      moves: `${TK} 4.d3 Bc5 5.c3`,
      notes: {
        '4...Bc5': {
          text: 'Black puts the bishop on its active diagonal. This position can also arise from the Giuoco Piano.',
        },
        '5.c3': {
          text: 'This is the main Giuoco Pianissimo position (3...Bc5 4.c3 Nf6 5.d3), reached by a different move order. Continue with the Pianissimo plans.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Giuoco Pianissimo',
        summary: 'The Two Knights move order has transposed into the main positional line of the repertoire.',
        transposesTo: 'italian.giuoco-piano.pianissimo',
      },
      sources: ['wikipedia-two-knights', 'lichess-chess-openings'],
    },
    {
      id: 'tk.quiet.h6',
      name: 'Black prevents Ng5: 4...h6',
      kind: 'opponent-branch',
      moves: `${TK} 4.d3 h6 5.O-O d6 6.c3`,
      notes: {
        '4...h6': {
          text: 'Black rules out Ng5 and Bg5 before deciding where the f8-bishop goes. It costs a tempo, which White uses to castle.',
          squares: ['g5:red'],
        },
        '6.c3': {
          text: 'White keeps the standard plan: c3 prepares d4 and gives the bishop a retreat after ...Na5.',
          arrows: ['c3d4'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Flexible slow setup',
        summary: 'Black\'s ...h6 has used a move; White continues with Re1, Nbd2-f1 and Bb3 as in the Pianissimo.',
      },
      sources: ['lichess-chess-openings'],
    },
  ],
}

/** Module D, aggressive path: 4.Ng5. */
export const twoKnightsKnightAttack: VariationDefinition = {
  id: 'italian.two-knights.knight-attack',
  parentId: 'italian.two-knights',
  name: 'Knight Attack: 4.Ng5',
  eco: 'C57',
  classificationName: 'Italian Game: Two Knights Defense, Knight Attack',
  category: 'aggressive',
  track: 'aggressive',
  startMoves: `${TK} 4.Ng5`,
  description:
    'White attacks f7 at once. After 4...d5 5.exd5 White usually wins a pawn, but Black gets fast development and the initiative with 5...Na5. This is a sharp choice, not a guaranteed attack.',
  difficulty: 'advanced',
  styles: ['aggressive', 'tactical'],
  strategicThemes: ['Material against development', 'Keeping the extra pawn safely'],
  tacticalThemes: ['Double attack on f7', 'The ...Na5 gambit', 'Knight traps on the rim'],
  lines: [
    {
      id: 'tk.ka.polerio',
      name: 'Main line: 5...Na5 6.Bb5+ c6 7.dxc6 bxc6 8.Be2',
      kind: 'principal',
      moves: `${TK} 4.Ng5 d5 5.exd5 Na5 6.Bb5+ c6 7.dxc6 bxc6 8.Be2 h6 9.Nf3 e4 10.Ne5 Bd6 11.d4 Qc7 12.Bd2`,
      notes: {
        '4.Ng5': {
          text: 'The knight and bishop now attack f7 together, and only the king defends it. White threatens Nxf7, forking the queen and rook.',
          threat: 'Nxf7, attacking the queen on d8 and the rook on h8.',
          arrows: ['g5f7:red', 'c4f7:red'],
          warning: 'This moves the same piece twice in the opening; if the attack does not gain material, White falls behind in development.',
        },
        '4...d5': {
          text: 'The standard defence: Black blocks the bishop\'s diagonal so that only the knight attacks f7.',
          arrows: ['d5c4:red'],
        },
        '5.exd5': {
          text: 'White takes the pawn and reopens the pressure: if Black recaptures with the knight, f7 becomes vulnerable again.',
        },
        '5...Na5': {
          text: 'Black does not recapture. The knight attacks the c4-bishop, gaining time; Black will give up a pawn for quick development. This is the most reliable defence.',
          arrows: ['a5c4:red'],
          motifs: ['Gambit for development'],
        },
        '6.Bb5+': {
          text: 'The bishop escapes with check, so Black has to answer the check before thinking about winning back the d5 pawn.',
        },
        '7.dxc6': {
          text: 'White takes a second pawn, temporarily, so that Black\'s queenside pawns are weakened after ...bxc6.',
        },
        '8.Be2': {
          text: 'The bishop retreats to safety. White is a pawn up, but Black has a lead in development and open lines.',
          warning: '8.Ba4? would be a mistake here: after ...h6 and ...e4 the knight is chased and ...Qd4 hits two pieces.',
        },
        '8...h6': { text: 'Black kicks the g5-knight, which has few good squares.' },
        '9.Nf3': {
          text: 'The knight retreats to f3, the natural square, but ...e4 will chase it again.',
        },
        '9...e4': {
          text: 'Black gains space with tempo; the knight must move a third time. This is the compensation Black gets for the pawn.',
          arrows: ['e4f3:red'],
        },
        '10.Ne5': {
          text: 'The knight takes up an active central post. It is well placed but needs support, which d4 provides.',
        },
        '11.d4': {
          text: 'White supports the e5-knight and opens the c1-bishop, so the extra pawn can be consolidated.',
          arrows: ['d4e5'],
        },
        '12.Bd2': {
          text: 'White completes development and prepares to castle. The position is complex: White has an extra pawn, Black has activity and pressure on e5.',
          plan: 'Castle short, keep the e5-knight supported, and return the pawn only if it eases the defence.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Extra pawn against initiative',
        summary:
          'White is a pawn up with a solid structure; Black has more space and active pieces. This is the old main line of the 4.Ng5 attack and deep theory continues from here.',
      },
      engineChecks: [{ label: '12.Bd2', claim: 'The position is playable for both sides; Black has compensation for the pawn.' }],
      sources: ['lichess-chess-openings', 'wikipedia-two-knights'],
    },
    {
      id: 'tk.ka.steinitz',
      name: 'Alternative: 9.Nh3',
      kind: 'alternative',
      moves: `${TK} 4.Ng5 d5 5.exd5 Na5 6.Bb5+ c6 7.dxc6 bxc6 8.Be2 h6 9.Nh3`,
      notes: {
        '9.Nh3': {
          text: 'The knight avoids ...e4 by retreating to the rim. It is awkward on h3 but can return via f4 or g1, and it no longer blocks the f-pawn.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Steinitz Variation',
        summary: 'A less common but playable retreat. Black continues developing with ...Bc5 or ...Bd6 and plays for the initiative.',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'tk.ka.bogoljubow',
      name: 'Alternative: 8.Qf3',
      kind: 'alternative',
      moves: `${TK} 4.Ng5 d5 5.exd5 Na5 6.Bb5+ c6 7.dxc6 bxc6 8.Qf3`,
      notes: {
        '8.Qf3': {
          text: 'The queen pins the c6 pawn against the a8-rook, so the b5-bishop is safe for a moment. It is the sharpest try to keep material.',
          arrows: ['f3a8:red'],
          warning: 'The queen comes out early and can become a target; Black has several active replies.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Bogoljubow Variation',
        summary: 'Very sharp. Black chooses between ...Rb8, ...cxb5 and ...Qc7. Use this line only after studying it in depth.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-two-knights'],
    },
    {
      id: 'tk.ka.kieseritzky',
      name: 'Alternative: 6.d3',
      kind: 'alternative',
      moves: `${TK} 4.Ng5 d5 5.exd5 Na5 6.d3 h6 7.Nf3 e4 8.Qe2 Nxc4 9.dxc4 Bc5 10.Nfd2`,
      notes: {
        '6.d3': {
          text: 'Instead of the bishop check, White supports the d5 pawn indirectly and keeps the bishop on c4 for one more move. Black wins the bishop pair after ...Nxc4.',
        },
        '8.Qe2': {
          text: 'The queen pins the e4 pawn, so the knight on f3 is not lost to ...exf3 and White can keep the material.',
        },
        '10.Nfd2': {
          text: 'The knight retreats to attack e4 again. White has the extra pawn; Black has the bishop pair and a lead in development.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Kieseritzky Variation',
        summary: 'White keeps an extra pawn but has given up the light-squared bishop. A sharp, theoretical position.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-two-knights'],
    },
    {
      id: 'tk.ka.ba4-mistake',
      name: 'Mistake: 8.Ba4?',
      kind: 'trap',
      moves: `${TK} 4.Ng5 d5 5.exd5 Na5 6.Bb5+ c6 7.dxc6 bxc6 8.Ba4 h6 9.Nf3 e4 10.Ne5 Qd4`,
      roles: { '8.Ba4': 'mistake', '10...Qd4': 'refutation' },
      notes: {
        '8.Ba4': {
          text: 'The bishop keeps an eye on c6, but on a4 it is loose and can be attacked along the fourth rank.',
          warning: 'Retreat to e2 instead: it protects the kingside and avoids the double attack that follows.',
        },
        '10.Ne5': {
          text: 'Retreating to g1 would lose more time, but on e5 the knight has no protection.',
        },
        '10...Qd4': {
          text: 'The queen attacks the e5-knight and the a4-bishop at the same time. White cannot protect both: Black wins material.',
          arrows: ['d4e5:red', 'd4a4:red'],
          motifs: ['Double attack', 'Loose pieces'],
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'Black wins a piece',
        summary: 'Two undefended White pieces on the same queen lines. Compare 8.Be2, which avoids the problem.',
      },
      engineChecks: [{ label: '10...Qd4', claim: 'Black wins material after 10...Qd4.' }],
      sources: ['wikipedia-two-knights'],
    },
    {
      id: 'tk.ka.fritz',
      name: 'Black counterattacks: 5...Nd4',
      kind: 'opponent-branch',
      moves: `${TK} 4.Ng5 d5 5.exd5 Nd4 6.c3 b5 7.Bf1 Nxd5 8.Ne4`,
      notes: {
        '5...Nd4': {
          text: 'Black centralizes the knight, eyes c2, and prepares ...b5 to deflect the bishop before recapturing on d5.',
          arrows: ['d4c2:orange'],
        },
        '6.c3': { text: 'White kicks the knight immediately and takes control of d4.' },
        '6...b5': {
          text: 'The point of Black\'s play: the bishop is attacked again and has to leave the a2-g8 diagonal.',
          arrows: ['b5c4:red'],
        },
        '7.Bf1': {
          text: 'The bishop retreats to its starting square. It looks passive, but it keeps the b5 pawn under attack and avoids tactics on the long diagonal.',
        },
        '8.Ne4': {
          text: 'The knight returns to the center, away from ...h6 and ...Qxg5 ideas, and covers important squares like d6 and f6.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Fritz Variation (Gruber line)',
        summary: 'White has given back the extra pawn for a safer position. Both sides have chances; theory continues.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-two-knights'],
    },
    {
      id: 'tk.ka.ulvestad',
      name: 'Black counterattacks: 5...b5',
      kind: 'opponent-branch',
      moves: `${TK} 4.Ng5 d5 5.exd5 b5 6.Bf1 Nd4 7.c3`,
      notes: {
        '5...b5': {
          text: 'Black offers a pawn to deflect the bishop before recapturing on d5.',
        },
        '6.Bf1': {
          text: 'The bishop declines the pawn and retreats, as in the Fritz Variation.',
        },
        '7.c3': {
          text: 'This is the same position as 5...Nd4 6.c3 b5 7.Bf1: the two counterattacks transpose.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Into the Fritz Variation',
        summary: 'The Ulvestad and Fritz move orders lead to the same position.',
        transposesTo: 'italian.two-knights.knight-attack',
      },
      sources: ['wikipedia-two-knights', 'lichess-chess-openings'],
    },
    {
      id: 'tk.ka.lolli',
      name: 'After 5...Nxd5: the Lolli Attack 6.d4',
      kind: 'opponent-branch',
      moves: `${TK} 4.Ng5 d5 5.exd5 Nxd5 6.d4`,
      roles: { '5...Nxd5': 'mistake' },
      notes: {
        '5...Nxd5': {
          text: 'Recapturing with the knight looks natural, but the knight on d5 can be attacked, and f7 is again defended only by the king.',
          warning: 'This recapture is considered risky; 5...Na5 is the main defence.',
        },
        '6.d4': {
          text: 'Instead of sacrificing on f7 at once, White opens the center while Black\'s king is still uncastled. The e5 pawn is attacked and lines toward the king open.',
          arrows: ['d4e5:red'],
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Lolli Attack',
        summary: 'A strong practical choice against 5...Nxd5. For the sacrifice 6.Nxf7, see the Fried Liver Attack.',
      },
      sources: ['wikipedia-fried-liver', 'lichess-chess-openings'],
    },
    {
      id: 'tk.ka.traxler',
      name: 'Black ignores f7: 4...Bc5 (Traxler Counterattack)',
      kind: 'opponent-branch',
      moves: `${TK} 4.Ng5 Bc5`,
      notes: {
        '4...Bc5': {
          text: 'Black lets White take on f7 and counterattacks f2 instead. The resulting positions are extremely sharp and full of sacrifices on both sides.',
          warning: 'Do not enter this without preparation; if you prefer to avoid it, choose 4.d3 against the Two Knights.',
          arrows: ['c5f2:red'],
        },
      },
      endpoint: {
        kind: 'outside-repertoire',
        title: 'Traxler Counterattack',
        summary: 'This repertoire does not cover the Traxler. Players who want to avoid it should use the quiet 4.d3.',
      },
      sources: ['wikipedia-two-knights', 'lichess-chess-openings'],
    },
  ],
}
