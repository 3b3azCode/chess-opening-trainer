import type { PieceTheme } from '../theme.types'

/**
 * Default piece theme: the Cburnett set by Colin M.L. Burnett (GPLv2+),
 * bundled unmodified from lichess-org/lila in public/pieces/cburnett.
 * See THIRD_PARTY_NOTICES.md.
 */
export const cburnettPieceTheme: PieceTheme = {
  id: 'cburnett',
  displayName: 'Cburnett',
  assetBasePath: 'pieces/cburnett',
  pieces: {
    wK: 'wK.svg',
    wQ: 'wQ.svg',
    wR: 'wR.svg',
    wB: 'wB.svg',
    wN: 'wN.svg',
    wP: 'wP.svg',
    bK: 'bK.svg',
    bQ: 'bQ.svg',
    bR: 'bR.svg',
    bB: 'bB.svg',
    bN: 'bN.svg',
    bP: 'bP.svg',
  },
  license: {
    name: 'GNU General Public License v2.0 or later',
    author: 'Colin M.L. Burnett',
    copyright: 'Colin M.L. Burnett',
    sourceUrl: 'https://github.com/lichess-org/lila/tree/master/public/piece/cburnett',
    licenseFile: 'pieces/cburnett/LICENSE.txt',
  },
}
