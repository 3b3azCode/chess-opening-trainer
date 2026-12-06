import type { VariationDefinition } from '../../opening.types.ts'

const FL = '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5 d5 5.exd5 Nxd5 6.Nxf7'

/** Module E: the knight sacrifice on f7 after 5...Nxd5. */
export const friedLiver: VariationDefinition = {
  id: 'italian.two-knights.fried-liver',
  parentId: 'italian.two-knights.knight-attack',
  name: 'Fried Liver Attack',
  aliases: [{ name: 'Fegatello Attack', sourceId: 'wikipedia-fried-liver' }],
  eco: 'C57',
  classificationName: 'Italian Game: Two Knights Defense, Fried Liver Attack',
  category: 'aggressive',
  track: 'aggressive',
  startMoves: FL,
  description:
    'Only possible because Black recaptured 5...Nxd5. White sacrifices the knight on f7 to drag the king into the center and attack it with queen, bishop and knight. Strong in practice, but not a proven win.',
  difficulty: 'advanced',
  styles: ['aggressive', 'tactical'],
  strategicThemes: ['King in the center', 'Initiative for material'],
  tacticalThemes: ['Knight sacrifice on f7', 'Pins on the d5-knight', 'Mating patterns with queen and bishop'],
  lines: [
    {
      id: 'fl.main',
      name: 'Main line: 7.Qf3+ Ke6 8.Nc3 Nb4 9.O-O',
      kind: 'principal',
      moves: `${FL} Kxf7 7.Qf3+ Ke6 8.Nc3 Nb4 9.O-O c6 10.d4`,
      notes: {
        '6.Nxf7': {
          text: 'The knight takes on f7, forking the queen and rook. Black must take, and the king is pulled out of its shelter.',
          arrows: ['f7d8:red', 'f7h8:red'],
          motifs: ['Knight sacrifice', 'Decoy'],
          warning: 'This is a real sacrifice: White is a piece down after ...Kxf7 and must keep attacking.',
        },
        '6...Kxf7': { text: 'Black accepts; declining would simply lose the exchange.' },
        '7.Qf3+': {
          text: 'The queen checks and attacks the d5-knight together with the c4-bishop. The knight is defended only by Black\'s queen, so the king has to step forward to protect it.',
          arrows: ['f3f7:red', 'f3d5:red'],
        },
        '7...Ke6': {
          text: 'The only way to keep the d5-knight. The king defends it from e6, in the middle of the board.',
          squares: ['e6:red'],
          warning: '7...Kg8?? loses at once to 8.Bxd5+, with mate in a few moves.',
        },
        '8.Nc3': {
          text: 'Another piece attacks the pinned d5-knight. White does not hurry; Black\'s king cannot run away easily.',
          arrows: ['c3d5:red'],
        },
        '8...Nb4': {
          text: 'Black defends d5 a second time and threatens ...Nxc2+, forking the king and rook.',
          arrows: ['b4c2:red', 'b4d5'],
        },
        '9.O-O': {
          text: 'White first brings the king to safety. Now ...Nxc2 no longer comes with check, so the fork of king and rook is gone, and the f1-rook can go to e1 against the king on e6.',
          motifs: ['King safety before attack'],
        },
        '9...c6': { text: 'Black supports the d5-knight with a pawn, securing the pinned piece.' },
        '10.d4': {
          text: 'White opens the center while the black king is still on e6. The c1-bishop and the rooks join the attack along the opened lines.',
          arrows: ['d4e5:red'],
          plan: 'Follow up with Re1 and Bg5 or Bf4; keep the king in the center.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Piece for attack',
        summary:
          'Black has an extra knight; White has a lasting initiative against the king on e6. The recorded engine check shows the balance.',
      },
      engineChecks: [{ label: '10.d4', claim: 'White has enough compensation for the piece.' }],
      sources: ['lichess-chess-openings', 'wikipedia-fried-liver'],
    },
    {
      id: 'fl.kg8',
      name: 'Defensive blunder: 7...Kg8??',
      kind: 'trap',
      moves: `${FL} Kxf7 7.Qf3+ Kg8 8.Bxd5+ Qxd5 9.Qxd5+ Be6 10.Qxe6#`,
      roles: { '7...Kg8': 'mistake', '8.Bxd5+': 'refutation' },
      notes: {
        '7...Kg8': {
          text: 'Running back toward the corner looks safe, but it abandons the d5-knight, and the king is boxed in by its own pieces.',
          warning: 'After the check on f3 the king must defend d5 from e6.',
        },
        '8.Bxd5+': {
          text: 'The bishop takes with check. The king has no squares, and the queen trade only leads to mate.',
          motifs: ['Back-rank mate pattern'],
        },
        '10.Qxe6#': { text: 'Mate: the queen on e6 covers f7, and the king on g8 is boxed in by its own bishop on f8, rook on h8 and pawns.' },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'Checkmate',
        summary: 'One wrong king move turns the Fried Liver into an immediate mate.',
      },
      sources: ['wikipedia-fried-liver'],
    },
    {
      id: 'fl.a3-mistake',
      name: 'Mistake: 9.a3?!',
      kind: 'trap',
      moves: `${FL} Kxf7 7.Qf3+ Ke6 8.Nc3 Nb4 9.a3 Nxc2+ 10.Kd1 Nxa1 11.Nxd5 Qh4`,
      roles: { '9.a3': 'mistake' },
      notes: {
        '9.a3': {
          text: 'Chasing the knight at once looks logical, but Black does not have to retreat.',
          warning: 'Black answers with ...Nxc2+ and grabs the a1-rook; with the queen still on f3, c2 is not covered.',
        },
        '9...Nxc2+': { text: 'The knight forks king and rook.', arrows: ['c2a1:red', 'c2e1:red'] },
        '11...Qh4': {
          text: 'Black brings the queen into play with threats against f2 and the white king, and the attack runs out. Black\'s king is safe enough and Black is up material.',
          arrows: ['h4f2:red'],
        },
      },
      endpoint: {
        kind: 'tactical-result',
        title: 'Black takes over',
        summary: 'Prefer 9.O-O or 9.Bb3: they keep the pressure without allowing the c2 fork.',
      },
      engineChecks: [{ label: '11...Qh4', claim: 'Black is better after 9.a3?! Nxc2+.' }],
      sources: ['wikipedia-fried-liver'],
    },
    {
      id: 'fl.qe4',
      name: 'Classical try: 9.Qe4',
      kind: 'alternative',
      moves: `${FL} Kxf7 7.Qf3+ Ke6 8.Nc3 Nb4 9.Qe4 c6 10.a3 Na6 11.d4 Nc7`,
      notes: {
        '9.Qe4': {
          text: 'The queen attacks the d5-knight, which the c4-bishop pins against the king on e6, and it also covers c2, so ...Nxc2+ is no longer possible.',
          arrows: ['e4d5:red'],
        },
        '9...c6': { text: 'Black supports the d5-knight with a pawn, finally securing it.' },
        '10.a3': {
          text: 'White chases the b4-knight away from its defensive post. Here, with the queen on e4, ...Nxc2+ does not work as it does after 9.a3.',
        },
        '11.d4': {
          text: 'White opens the center while the black king is still on e6.',
          arrows: ['d4e5:red'],
        },
        '11...Nc7': {
          text: 'The knight returns to defend d5 and e6. With accurate defence Black consolidates the extra piece.',
        },
      },
      endpoint: {
        kind: 'theory-limit',
        title: 'Black consolidates',
        summary:
          'A well-known line, but the recorded engine check favours Black here. That is why this repertoire prefers 9.O-O.',
      },
      engineChecks: [{ label: '11...Nc7', claim: 'With accurate defence Black is better.' }],
      sources: ['wikipedia-fried-liver'],
    },
  ],
}
