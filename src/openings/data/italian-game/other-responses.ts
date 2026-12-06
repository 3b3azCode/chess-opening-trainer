import type { VariationDefinition } from '../../opening.types.ts'

const ROOT = '1.e4 e5 2.Nf3 Nc6 3.Bc4'

/** Rarer third moves for Black, each with a practical answer. */
export const parisDefense: VariationDefinition = {
  id: 'italian.paris-defense',
  parentId: null,
  name: 'Paris Defense: 3...d6',
  aliases: [{ name: 'Semi-Italian Opening', sourceId: 'wikipedia-paris-defense' }],
  eco: 'C50',
  classificationName: 'Italian Game: Paris Defense',
  category: 'alternative-defenses',
  track: 'main',
  startMoves: `${ROOT} d6`,
  description:
    'Black supports e5 with a pawn and plans an early ...Bg4 to fight for d4. White takes the center with 4.d4 and meets the pin with h3.',
  difficulty: 'beginner',
  styles: ['classical'],
  strategicThemes: ['Center with d4', 'Breaking the pin on f3 with h3'],
  tacticalThemes: ['Early bishop pins'],
  lines: [
    {
      id: 'pd.bg4',
      name: 'Main line: 4.d4 Bg4 5.h3',
      kind: 'principal',
      moves: `${ROOT} d6 4.d4 Bg4 5.h3 Bxf3 6.Qxf3 Nf6 7.d5`,
      notes: {
        '3...d6': { text: 'A solid but passive move: it defends e5 and opens the c8-bishop, but it blocks the f8-bishop.' },
        '4.d4': {
          text: 'White challenges e5 right away, before Black has finished development.',
          arrows: ['d4e5:red'],
        },
        '4...Bg4': {
          text: 'The early pin: the f3-knight can no longer defend d4 comfortably, and Black hopes to win the center.',
          arrows: ['g4f3:red', 'g4d1'],
          motifs: ['Pin'],
        },
        '5.h3': {
          text: 'White asks the bishop at once. Trading on f3 gives White the bishop pair; retreating keeps the pin but costs time.',
        },
        '6.Qxf3': {
          text: 'The queen recaptures, eyes f7 together with the bishop, and keeps White\'s structure intact.',
          arrows: ['f3f7:red', 'c4f7:red'],
        },
        '7.d5': {
          text: 'White gains space with tempo against the c6-knight and keeps the bishop pair. Black is cramped.',
          arrows: ['d5c6:red'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Bishop pair and space',
        summary: 'White has the two bishops and more space; Black has a solid but passive position.',
      },
      sources: ['wikipedia-paris-defense', 'lichess-chess-openings'],
    },
    {
      id: 'pd.exd4',
      name: 'Black gives up the center: 4...exd4',
      kind: 'opponent-branch',
      moves: `${ROOT} d6 4.d4 exd4 5.Nxd4 Nf6 6.Nc3`,
      notes: {
        '4...exd4': { text: 'Black releases the center to develop freely.' },
        '6.Nc3': {
          text: 'White has the freer position: a pawn on e4 against d6, with easy development and castling next.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Freer game for White',
        summary: 'White develops with Be3 or O-O and keeps the central space advantage.',
      },
      sources: ['wikipedia-paris-defense'],
    },
    {
      id: 'pd.be7',
      name: 'Transposition: 4...Be7',
      kind: 'opponent-branch',
      moves: `${ROOT} d6 4.d4 Be7`,
      notes: {
        '4...Be7': {
          text: 'This is the Hungarian Defense after 3...Be7 4.d4 d6, reached by a different move order.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Hungarian Defense',
        summary: 'Continue with the Hungarian plans: 5.d5 and queenside expansion.',
        transposesTo: 'italian.hungarian',
      },
      sources: ['wikipedia-paris-defense'],
    },
  ],
}

export const rousseauGambit: VariationDefinition = {
  id: 'italian.rousseau-gambit',
  parentId: null,
  name: 'Rousseau Gambit: 3...f5',
  eco: 'C50',
  classificationName: 'Italian Game: Rousseau Gambit',
  category: 'alternative-defenses',
  track: 'main',
  startMoves: `${ROOT} f5`,
  description:
    'Black strikes at e4 with the f-pawn, a King\'s Gambit idea with colours reversed. It weakens Black\'s kingside, and the central reply 4.d4 gives White a clear advantage.',
  difficulty: 'intermediate',
  styles: ['tactical'],
  strategicThemes: ['Exploiting a weakened kingside', 'Opening the center against the king'],
  tacticalThemes: ['Checks on h5', 'Pins on the c6-knight'],
  lines: [
    {
      id: 'rg.d4',
      name: 'Main line: 4.d4 fxe4 5.Nxe5',
      kind: 'principal',
      moves: `${ROOT} f5 4.d4 fxe4 5.Nxe5 d5 6.Bb5 Ne7 7.O-O a6 8.Bxc6+ bxc6 9.f3 Ng6 10.fxe4 Nxe5 11.dxe5 dxe4 12.Qh5+ g6 13.Qe2`,
      notes: {
        '3...f5': {
          text: 'The pawn attacks e4 but weakens the e8-h5 diagonal and the squares around Black\'s king.',
          squares: ['f7:orange', 'g6:orange'],
        },
        '4.d4': {
          text: 'White answers in the center instead of taking the pawn: the e5 pawn is attacked, and opening lines suits the side with the safer king.',
          arrows: ['d4e5:red'],
        },
        '5.Nxe5': {
          text: 'The knight takes the center pawn and hits c6 and f7.',
          arrows: ['e5f7:red', 'e5c6:red'],
        },
        '6.Bb5': {
          text: 'The bishop pins the c6-knight, adding pressure on the knight that defends e5 and keeping the e5-knight strong.',
          arrows: ['b5c6:red'],
        },
        '8.Bxc6+': {
          text: 'White gives up the bishop to damage Black\'s queenside pawns and remove a key defender.',
        },
        '9.f3': {
          text: 'White attacks the advanced e4 pawn to open the f-file toward Black\'s king.',
          arrows: ['f3e4:red'],
        },
        '9...Ng6': {
          text: 'Black challenges the strong e5-knight at once. Passive moves such as 9...Bf5? allow White to open the f-file with a winning attack.',
        },
        '10.fxe4': { text: 'White opens the f-file toward Black\'s king.' },
        '12.Qh5+': { text: 'The check forces ...g6, weakening the dark squares around Black\'s king.' },
        '13.Qe2': {
          text: 'The queen attacks the e4 pawn. Black\'s pawns on c6, c7 and e4 are weak, and White\'s pieces develop easily.',
          arrows: ['e2e4:red'],
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'White is better',
        summary: 'Black\'s pawn structure is damaged and the e4 pawn is under fire. White has the more pleasant position.',
      },
      engineChecks: [{ label: '13.Qe2', claim: 'White is better.' }],
      sources: ['wikipedia-rousseau-gambit'],
    },
    {
      id: 'rg.d6',
      name: 'Black defends with 4...d6',
      kind: 'opponent-branch',
      moves: `${ROOT} f5 4.d4 d6 5.Ng5 Nh6 6.d5 Ne7 7.Nc3`,
      notes: {
        '4...d6': { text: 'Black holds e5, but the light squares weakened by ...f5 (e6 and the a2-g8 diagonal) remain a problem.' },
        '5.Ng5': {
          text: 'The knight joins the bishop against the weakened light squares: it eyes e6 and f7.',
          arrows: ['g5e6:red', 'g5f7:red', 'c4g8:red'],
          motifs: ['Weak light squares'],
        },
        '5...Nh6': { text: 'The knight covers f7 and keeps White\'s knight out of f7.' },
        '6.d5': {
          text: 'The pawn gains space with tempo against the c6-knight and takes control of e6.',
          arrows: ['d5c6:red', 'd5e6'],
        },
        '7.Nc3': {
          text: 'White develops and adds pressure on e4 and f5. Black is cramped and the light squares around the king stay weak.',
        },
      },
      endpoint: {
        kind: 'strategic-goal',
        title: 'Light-square pressure',
        summary: 'White has more space and lasting pressure on the weakened light squares around Black\'s king.',
      },
      engineChecks: [{ label: '7.Nc3', claim: 'White is clearly better.' }],
      sources: ['wikipedia-rousseau-gambit'],
    },
  ],
}

export const antiFriedLiver: VariationDefinition = {
  id: 'italian.anti-fried-liver',
  parentId: null,
  name: 'Anti-Fried Liver: 3...h6',
  eco: 'C50',
  classificationName: 'Italian Game: Anti-Fried Liver Defense',
  category: 'alternative-defenses',
  track: 'main',
  startMoves: `${ROOT} h6`,
  description:
    'Black prevents Ng5 before playing ...Nf6. It costs a tempo; White simply builds the quiet Italian setup, which often transposes into a Giuoco Pianissimo line with ...h6.',
  difficulty: 'beginner',
  styles: ['positional'],
  strategicThemes: ['Using the extra tempo for development', 'Transposing into known structures'],
  tacticalThemes: [],
  lines: [
    {
      id: 'afl.main',
      name: 'Quiet setup: 4.c3 Nf6 5.d3',
      kind: 'principal',
      moves: `${ROOT} h6 4.c3 Nf6 5.d3 Bc5 6.O-O d6`,
      notes: {
        '3...h6': {
          text: 'Black stops Ng5 in advance, so 3...Nf6 4.Ng5 lines are avoided. It is not a developing move, so White is a tempo up compared to normal lines.',
          squares: ['g5:red'],
        },
        '4.c3': { text: 'White starts the familiar plan: c3 prepares d4 and gives the bishop a retreat.' },
        '5.d3': { text: 'The pawn protects e4 against the f6-knight.' },
        '6...d6': {
          text: 'This is the Giuoco Pianissimo line 4.c3 Nf6 5.d3 d6 6.O-O h6, reached by a different move order.',
          motifs: ['Transposition'],
        },
      },
      endpoint: {
        kind: 'transposition',
        title: 'Giuoco Pianissimo with ...h6',
        summary: 'Continue with Re1, Nbd2-f1-g3 as in the Pianissimo.',
        transposesTo: 'italian.giuoco-piano.pianissimo',
      },
      sources: ['lichess-chess-openings'],
    },
  ],
}
