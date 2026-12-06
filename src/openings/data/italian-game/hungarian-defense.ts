import type { VariationDefinition } from '../../opening.types.ts'

const HD = '1.e4 e5 2.Nf3 Nc6 3.Bc4 Be7'

/** Module G: 3...Be7, a quiet and slightly passive defence. */
export const hungarianDefense: VariationDefinition = {
  id: 'italian.hungarian',
  parentId: null,
  name: 'Hungarian Defense',
  eco: 'C50',
  classificationName: 'Italian Game: Hungarian Defense',
  category: 'alternative-defenses',
  track: 'main',
  startMoves: HD,
  description:
    'Black avoids the tactics of the Two Knights and the Giuoco Piano with the modest 3...Be7. Because the bishop does not control d4, White can take the center at once with 4.d4 and keep a space advantage.',
  difficulty: 'beginner',
  styles: ['classical', 'positional'],
  strategicThemes: ['Taking the center with d4', 'Space advantage', 'Closing the center with d5'],
  tacticalThemes: ['Double attack on e5 and f7'],
  lines: [
    {
      id: 'hd.exd4',
      name: 'Main line: 4.d4 exd4 5.Nxd4',
      kind: 'principal',
      moves: `${HD} 4.d4 exd4 5.Nxd4 Nf6 6.Nc3 O-O 7.O-O d6 8.h3`,
      notes: {
        '3...Be7': {
          text: 'The bishop takes a modest square. It prepares quick castling but does not fight for d4, which is the main drawback of the move.',
        },
        '4.d4': {
          text: 'Because the e7-bishop does not cover d4, White can strike in the center immediately. This is the most testing reply.',
          arrows: ['d4e5:red'],
          motifs: ['Exploiting a passive setup'],
        },
        '4...exd4': {
          text: 'Black gives up the center to free the position.',
        },
        '5.Nxd4': {
          text: 'White recaptures with the knight and keeps the e4 pawn against Black\'s d6 pawn: a space advantage similar to the Scotch Game.',
          squares: ['e4'],
        },
        '6.Nc3': {
          text: 'White develops and protects e4. The structure gives White more space in the center.',
        },
        '8.h3': {
          text: 'A useful prophylactic move: it stops ...Bg4 and ...Ng4, so White can calmly continue with Be3, f4 or Re1.',
          squares: ['g4:red'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Space advantage',
        summary: 'White has more central space and freer pieces. Black is solid but must be careful to avoid getting cramped.',
      },
      engineChecks: [{ label: '8.h3', claim: 'White keeps a small but stable advantage.' }],
      sources: ['lichess-chess-openings', 'wikipedia-hungarian-defense'],
    },
    {
      id: 'hd.d6',
      name: 'Black holds e5: 4...d6 5.d5',
      kind: 'opponent-branch',
      moves: `${HD} 4.d4 d6 5.d5 Nb8 6.Bd3 Nf6 7.c4 O-O 8.Nc3`,
      notes: {
        '4...d6': { text: 'Black keeps a pawn on e5, aiming for a solid but cramped position.' },
        '5.d5': {
          text: 'White closes the center with tempo. The c6-knight must retreat, and White gets a lasting space advantage.',
          arrows: ['d5c6:red'],
        },
        '6.Bd3': {
          text: 'The bishop steps back to d3, out of reach of ...Nb6 or ...b5 ideas, and clears the c-pawn so White can play c4.',
        },
        '7.c4': {
          text: 'With c4 White supports d5 and prepares queenside expansion with b4 and c5.',
          arrows: ['c4c5'],
          motifs: ['Queenside expansion'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Closed center, queenside plan',
        summary: 'White plays on the queenside (b4, c5), Black looks for ...f5 on the kingside. White has more space.',
      },
      sources: ['wikipedia-hungarian-defense', 'lichess-chess-openings'],
    },
    {
      id: 'hd.nxe5-trap',
      name: 'Trap: 5.dxe5 Nxe5? 6.Nxe5 dxe5 7.Qh5',
      kind: 'trap',
      moves: `${HD} 4.d4 d6 5.dxe5 Nxe5 6.Nxe5 dxe5 7.Qh5`,
      roles: { '5.dxe5': 'alternative', '5...Nxe5': 'mistake', '7.Qh5': 'refutation' },
      notes: {
        '5.dxe5': { text: 'White releases the tension, aiming for a simpler position.' },
        '5...Nxe5': {
          text: 'Recapturing with the knight looks active, but after the exchange on e5 the e5 pawn and f7 can be attacked together.',
          warning: 'Recapture with the pawn (5...dxe5) instead.',
        },
        '7.Qh5': {
          text: 'The queen attacks e5 and f7 at the same time; f7 is also hit by the c4-bishop. Black cannot cover both, so White wins a pawn.',
          arrows: ['h5e5:red', 'h5f7:red', 'c4f7:red'],
          motifs: ['Double attack'],
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'White wins a pawn',
        summary: 'A typical double attack against e5 and f7 in Italian structures.',
      },
      engineChecks: [{ label: '7.Qh5', claim: 'White wins a pawn.' }],
      sources: ['wikipedia-hungarian-defense'],
    },
    {
      id: 'hd.d3',
      name: 'Transposition: 4.d3 Nf6',
      kind: 'alternative',
      moves: `${HD} 4.d3 Nf6`,
      notes: {
        '4.d3': {
          text: 'The quiet option. It is less testing than 4.d4, but it is useful to know that it leads straight into a familiar position.',
        },
        '4...Nf6': {
          text: 'This is the Two Knights position after 4.d3 Be7, reached by a different move order.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Two Knights: Quiet System',
        summary: 'Same position as 3...Nf6 4.d3 Be7; continue with the plans of that line.',
        transposesTo: 'italian.two-knights.quiet',
      },
      sources: ['wikipedia-hungarian-defense'],
    },
  ],
}
