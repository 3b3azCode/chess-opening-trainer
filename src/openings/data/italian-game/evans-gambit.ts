import type { VariationDefinition } from '../../opening.types.ts'

const EG = '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4'

/** Module F: the Evans Gambit, a pawn for time and a big center. */
export const evansGambit: VariationDefinition = {
  id: 'italian.giuoco-piano.evans',
  parentId: 'italian.giuoco-piano',
  name: 'Evans Gambit',
  eco: 'C51',
  classificationName: 'Italian Game: Evans Gambit',
  category: 'gambits',
  track: 'aggressive',
  startMoves: EG,
  description:
    'White offers the b-pawn to deflect the c5-bishop, then plays c3 and d4 with tempo. White gets a lead in development and a strong center for the pawn, but Black has sound ways to return material or decline the gambit.',
  difficulty: 'advanced',
  styles: ['gambit', 'aggressive'],
  strategicThemes: ['Material for development and center', 'Keeping Black\'s king in the center', 'Using the open c- and d-files'],
  tacticalThemes: ['Pins on the a5-e1 diagonal', 'Qb3 against f7', 'Ba3 against castling'],
  lines: [
    {
      id: 'eg.mieses',
      name: 'Accepted: 4...Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O Nge7',
      kind: 'principal',
      moves: `${EG} Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O Nge7 8.cxd4 d5 9.exd5 Nxd5 10.Ba3`,
      notes: {
        '4.b4': {
          text: 'White offers a pawn. If the bishop takes, c3 will come with tempo and d4 follows, building the center that the quiet lines need several moves to prepare.',
          arrows: ['b4c5:red', 'c2c3', 'd2d4'],
          motifs: ['Gambit', 'Deflection'],
        },
        '4...Bxb4': { text: 'Black accepts. The bishop must now spend more time retreating.' },
        '5.c3': {
          text: 'The pawn attacks the bishop and prepares d4. White gains time while Black\'s bishop moves a third time.',
          arrows: ['c3b4:red', 'c3d4'],
        },
        '5...Ba5': {
          text: 'The most common retreat. From a5 the bishop pins the c3 pawn against the king once White plays d4, which is why White often castles before recapturing on d4.',
          arrows: ['a5e1:red'],
        },
        '6.d4': {
          text: 'The central strike. White offers a second pawn to open lines while Black\'s kingside is undeveloped.',
          arrows: ['d4e5:red'],
        },
        '7.O-O': {
          text: 'White cannot take back on d4 yet because the c3 pawn is pinned. Castling removes the pin and brings the rook toward the center.',
          motifs: ['Unpinning'],
        },
        '7...Nge7': {
          text: 'A modern, solid defence: the knight goes to e7 so that ...d5 can follow, giving back material to complete development.',
        },
        '8.cxd4': {
          text: 'With the king castled, the c3 pawn is no longer pinned and White rebuilds the center.',
        },
        '8...d5': {
          text: 'Black returns the pawn to open the c8-bishop and to fight for the center before White can play d5 or Ng5.',
        },
        '10.Ba3': {
          text: 'The bishop takes the a3-f8 diagonal and stops Black from castling kingside. Black\'s king may have to stay in the center for a while.',
          arrows: ['a3e7', 'a3f8:red'],
          motifs: ['Preventing castling'],
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Initiative against the uncastled king',
        summary: 'Material is roughly level. White has the initiative and stops Black from castling; Black has a solid knight on d5. Check the recorded engine evaluation below.',
      },
      engineChecks: [{ label: '10.Ba3', claim: 'White has play for the returned material; the position is roughly balanced.' }],
      sources: ['lichess-chess-openings', 'wikipedia-evans-gambit'],
    },
    {
      id: 'eg.levenfish',
      name: 'Accepted: 6...d6 (Bronstein Defense)',
      kind: 'opponent-branch',
      moves: `${EG} Bxb4 5.c3 Ba5 6.d4 d6 7.Qb3 Qd7 8.dxe5 dxe5 9.O-O Bb6 10.Ba3 Na5 11.Nxe5`,
      notes: {
        '6...d6': { text: 'Black holds e5 instead of taking on d4, keeping the extra pawn but staying cramped.' },
        '7.Qb3': {
          text: 'The queen joins the bishop against f7 and attacks along the b-file. Black must defend f7 carefully.',
          arrows: ['b3f7:red', 'c4f7:red'],
        },
        '7...Qd7': { text: 'The queen defends f7 and keeps the bishop on a5 protected.' },
        '10.Ba3': {
          text: 'The bishop stops Black from castling kingside, keeping the king in the center.',
          arrows: ['a3f8:red'],
        },
        '10...Na5': {
          text: 'Black attacks the queen and the c4-bishop at the same time.',
          arrows: ['a5b3:red', 'a5c4:red'],
        },
        '11.Nxe5': {
          text: 'White ignores the attack on the queen, wins back the pawn and hits the d7-queen and f7. Black answers by trading queens with ...Nxb3, and the position settles down.',
          arrows: ['e5d7:red', 'e5f7:red'],
          motifs: ['Counterattack'],
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Material regained',
        summary: 'Material is level again. The recorded engine check rates the position as balanced: this defence is a reliable answer to the gambit.',
      },
      engineChecks: [{ label: '11.Nxe5', claim: 'Material is level and the position is roughly balanced.' }],
      sources: ['lichess-chess-openings', 'wikipedia-evans-gambit'],
    },
    {
      id: 'eg.anderssen',
      name: 'Accepted: 5...Be7 (Anderssen Variation)',
      kind: 'opponent-branch',
      moves: `${EG} Bxb4 5.c3 Be7 6.d4 Na5 7.Be2`,
      notes: {
        '5...Be7': {
          text: 'A solid retreat: the bishop cannot be harassed again and avoids the pin on the a5-e1 diagonal.',
        },
        '6...Na5': {
          text: 'Black attacks the c4-bishop to remove White\'s most dangerous attacking piece.',
          arrows: ['a5c4:red'],
        },
        '7.Be2': {
          text: 'White keeps the bishop rather than allowing the trade, and will recapture on d4 with the queen or a pawn after ...exd4.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Solid defence',
        summary: 'Black has kept the extra pawn for now but has fewer active pieces. White plays for central control with d4 and quick development.',
      },
      sources: ['lichess-chess-openings', 'wikipedia-evans-gambit'],
    },
    {
      id: 'eg.mcdonnell',
      name: 'Accepted: 5...Bc5 (McDonnell Defense)',
      kind: 'opponent-branch',
      moves: `${EG} Bxb4 5.c3 Bc5 6.d4 exd4 7.O-O d6 8.cxd4 Bb6 9.Nc3 Bg4 10.Qa4`,
      notes: {
        '5...Bc5': {
          text: 'The bishop returns to c5, where d4 will hit it again. It is considered less flexible than ...Ba5 or ...Be7.',
        },
        '8.cxd4': { text: 'White has the ideal center for one pawn.' },
        '9.Nc3': {
          text: 'White develops and supports e4 and d5. The center and lead in development are the compensation.',
          squares: ['e4', 'd4'],
        },
        '9...Bg4': { text: 'Black pins the f3-knight to increase pressure on d4.', arrows: ['g4f3:red'] },
        '10.Qa4': {
          text: 'The queen pins the c6-knight against the king, so it no longer defends d4 or e5 effectively, and it prepares d5.',
          arrows: ['a4c6:red'],
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Fraser Attack',
        summary: 'A sharp position with White\'s center against Black\'s extra pawn and pins. Deep theory continues.',
      },
      sources: ['lichess-chess-openings'],
    },
    {
      id: 'eg.declined',
      name: 'Declined: 4...Bb6 5.a4',
      kind: 'opponent-branch',
      moves: `${EG} Bb6 5.a4 a6 6.Nc3`,
      notes: {
        '4...Bb6': {
          text: 'Black declines the pawn and keeps the bishop on the a7-g1 diagonal. Now White\'s b4 pawn has loosened the queenside.',
        },
        '5.a4': {
          text: 'White uses the b4 pawn for space: a4-a5 threatens to trap the bishop, so Black has to react.',
          arrows: ['a4a5:red'],
        },
        '6.Nc3': {
          text: 'White develops and keeps the option of Nd5 to hit the b6-bishop. The b4 pawn has given White extra queenside space.',
          arrows: ['c3d5'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Queenside space',
        summary: 'With the gambit declined, White has a free hand on the queenside and normal development.',
      },
      sources: ['lichess-chess-openings'],
    },
  ],
}
