import type { VariationDefinition } from '../../opening.types.ts'

/** Module A: the move order of the Open Sicilian up to the Najdorf move 5...a6, and why Black plays each move. */
export const najdorfFundamentals: VariationDefinition = {
  id: 'najdorf.fundamentals',
  parentId: null,
  name: 'Najdorf Fundamentals',
  category: 'fundamentals',
  track: 'main',
  startMoves: '',
  description:
    'How Black reaches the Najdorf: the Sicilian move 1...c5, the exchange of the c-pawn for White\'s d-pawn, and the small move 5...a6 that keeps every plan open.',
  difficulty: 'intermediate',
  styles: ['aggressive', 'tactical'],
  strategicThemes: ['An asymmetrical pawn structure', 'Two central pawns against one', 'Controlling b5 with ...a6'],
  tacticalThemes: ['Pressure on e4'],
  lines: [
    {
      id: 'nj.fund.main',
      name: 'Reaching the Najdorf',
      kind: 'principal',
      moves: '1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6',
      notes: {
        '1.e4': {
          text: 'White takes space in the center and opens lines for the queen and the f1-bishop. The Sicilian is one of Black\'s answers to this move.',
        },
        '1...c5': {
          text: 'Black fights for the d4 square from the side instead of copying White with ...e5. The position becomes unbalanced from the first move, which gives both sides chances to win.',
          arrows: ['c5d4'],
          motifs: ['Fighting for the center from the side'],
        },
        '2.Nf3': {
          text: 'The knight develops and prepares d4.',
          arrows: ['f3d4'],
        },
        '2...d6': {
          text: 'The pawn covers e5, so the knight can come to f6 later without being chased by e4-e5. It also opens the c8-bishop.',
          squares: ['e5'],
        },
        '3.d4': {
          text: 'White opens the center at once, as in most main lines of the Sicilian.',
        },
        '3...cxd4': {
          text: 'Black trades a wing pawn for a central one. Black now has two central pawns (d6 and e7) against White\'s single e4 pawn, and the c-file is half open for the rooks.',
          motifs: ['Trading a wing pawn for a center pawn'],
        },
        '4.Nxd4': {
          text: 'The knight recaptures on a strong central square. White is ahead in development and has more space.',
        },
        '4...Nf6': {
          text: 'The knight develops with an attack on e4, so White has to defend it.',
          arrows: ['f6e4:red'],
        },
        '5.Nc3': {
          text: 'The natural way to defend e4. The knight now stands in front of the c-pawn, so White can no longer build a bind with c2-c4.',
        },
        '5...a6': {
          text: 'The Najdorf move. It takes the b5 square away from White\'s pieces (no Nb5 or Bb5+), prepares ...e5 without allowing a knight jump to b5 and d6, and prepares ...b5 to expand on the queenside. Black also waits to see which set-up White chooses.',
          plan: 'Answer White\'s choice: against 6.Be3 Black plays ...e5 and fights for the d5 square.',
          squares: ['b5'],
          motifs: ['A flexible waiting move'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'The Najdorf position',
        summary:
          'Black has a flexible position with chances on the queenside and in the center. White must now choose a plan: the English Attack with 6.Be3, the sharp 6.Bg5, or a quieter set-up with 6.Be2.',
      },
      engineChecks: [{ label: '5...a6', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters', 'wikipedia-sicilian'],
    },
  ],
}
