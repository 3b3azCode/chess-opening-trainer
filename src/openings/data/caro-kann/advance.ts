import type { VariationDefinition } from '../../opening.types.ts'

const AV = '1.e4 c6 2.d4 d5 3.e5'

/** Module C: the Advance Variation, 3...Bf5 and the ...c5 break. */
export const caroAdvance: VariationDefinition = {
  id: 'caro.advance',
  parentId: null,
  name: 'Advance Variation',
  eco: 'B12',
  classificationName: 'Caro-Kann Defense: Advance Variation',
  category: 'advance',
  track: 'main',
  startMoves: AV,
  description:
    'White closes the center with 3.e5 and takes space. Black first develops the light-squared bishop outside the pawn chain, then plays ...e6 and attacks the base of the chain with ...c5.',
  difficulty: 'intermediate',
  styles: ['solid', 'positional'],
  strategicThemes: ['Developing the c8-bishop before ...e6', 'Attacking the base of the pawn chain with ...c5', 'Pressure on d4 and e5'],
  tacticalThemes: ['Opening the c-file'],
  lines: [
    {
      id: 'ck.advance.main',
      name: 'Short Variation: 4.Nf3 e6 5.Be2 c5 6.Be3',
      kind: 'principal',
      moves: `${AV} Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 cxd4 7.Nxd4 Ne7 8.Nd2 Nbc6`,
      notes: {
        '3.e5': {
          text: 'White advances and closes the center. The pawn on e5 takes the f6 square from Black\'s knight and gives White more space.',
          squares: ['e5', 'f6:red'],
        },
        '3...Bf5': {
          text: 'The key idea of the Caro-Kann: the bishop comes out before ...e6. In the French Defense the same bishop stays locked behind the e6 pawn.',
          plan: 'Play ...e6 next, then attack d4 with ...c5.',
          arrows: ['c8f5'],
          motifs: ['Developing the c8-bishop early'],
        },
        '4.Nf3': {
          text: 'A calm developing move. White prepares Be2 and castling.',
        },
        '4...e6': {
          text: 'Now ...e6 is free of drawbacks: it supports d5 and opens the f8-bishop.',
        },
        '5.Be2': {
          text: 'White prepares to castle short.',
        },
        '5...c5': {
          text: 'The thematic break. Black attacks d4, the pawn that holds up White\'s whole chain d4-e5.',
          plan: 'Develop the knights to e7 and c6 and keep pressing d4 and e5.',
          arrows: ['c5d4:red'],
          motifs: ['Attacking the base of the pawn chain'],
        },
        '6.Be3': {
          text: 'The bishop defends d4.',
          arrows: ['e3d4'],
        },
        '6...cxd4': {
          text: 'Black exchanges and opens the c-file.',
        },
        '7.Nxd4': {
          text: 'White recaptures with the knight. The e5 pawn is now no longer supported by a pawn.',
          squares: ['e5:orange'],
        },
        '7...Ne7': {
          text: 'The knight heads for c6 or g6, where it will hit d4 or e5. On e7 it does not block the f8-bishop or the other knight.',
          arrows: ['e7c6', 'e7g6'],
        },
        '8.Nd2': {
          text: 'White develops the last knight toward f3, where it will defend d4 and e5.',
        },
        '8...Nbc6': {
          text: 'The knight joins the fight for d4 and e5.',
          arrows: ['c6d4:red', 'c6e5:red'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Pressure on the center',
        summary:
          'Black has opened the c-file and brought both knights toward d4 and e5. White has to defend the e5 pawn, while Black continues with ...Qb6 or ...Ng6.',
      },
      engineChecks: [{ label: '8...Nbc6', claim: 'The position is close to equal.' }],
      sources: ['lichess-chess-openings', 'lichess-masters', 'wikipedia-caro-kann'],
    },
    {
      id: 'ck.advance.castle',
      name: 'Short Variation: 6.O-O Nc6 7.c3',
      kind: 'opponent-branch',
      moves: `${AV} Bf5 4.Nf3 e6 5.Be2 c5 6.O-O Nc6 7.c3 cxd4 8.cxd4 Nge7`,
      notes: {
        '6.O-O': {
          text: 'White castles and leaves d4 to look after itself for one move.',
        },
        '6...Nc6': {
          text: 'The knight adds pressure on d4.',
          arrows: ['c6d4:red'],
        },
        '7.c3': {
          text: 'White supports d4 with a pawn, keeping the chain c3-d4-e5.',
        },
        '7...cxd4': {
          text: 'Black exchanges and opens the c-file.',
        },
        '8.cxd4': {
          text: 'White recaptures with the pawn. The center holds, but the c-file is now open for Black.',
        },
        '8...Nge7': {
          text: 'The knight goes to e7 and can continue to c8-b6 or g6, or to f5 to hit d4 again.',
          arrows: ['e7f5', 'e7g6'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'The open c-file',
        summary: 'Black has traded on d4 and opened the c-file. Next come ...Nf5 or ...Ng6 against White\'s center and ...Rc8 on the open file.',
      },
      engineChecks: [{ label: '8...Nge7', claim: 'The position is close to equal.' }],
      sources: ['lichess-masters'],
    },
  ],
}
