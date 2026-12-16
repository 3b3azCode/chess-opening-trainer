import type { PieceTheme } from '../theme.types'

/** MPChess by Maxime Chupin (GPLv3+), recoloured and shaded for this project. See THIRD_PARTY_NOTICES.md. */
export const mpchessPieceTheme: PieceTheme = {
  id: 'mpchess',
  displayName: 'MPChess',
  assetBasePath: 'pieces/mpchess',
  pieces: {
    wK: 'wK.svg', wQ: 'wQ.svg', wR: 'wR.svg', wB: 'wB.svg', wN: 'wN.svg', wP: 'wP.svg',
    bK: 'bK.svg', bQ: 'bQ.svg', bR: 'bR.svg', bB: 'bB.svg', bN: 'bN.svg', bP: 'bP.svg',
  },
  license: {
    name: 'GNU General Public License v3.0 or later',
    author: 'Maxime Chupin',
    copyright: 'Maxime Chupin',
    sourceUrl: 'https://github.com/lichess-org/lila/tree/347ae4a24e764efe40ed436bf7df4f2c10cd2691/public/piece/mpchess',
    licenseFile: 'pieces/mpchess/LICENSE.txt',
  },
}

