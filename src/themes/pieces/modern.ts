import type { PieceTheme } from '../theme.types'

/**
 * Alternative piece theme: the Chessnut set by Alexis Luengas (Apache 2.0),
 * bundled unmodified in public/pieces/modern. See THIRD_PARTY_NOTICES.md.
 */
export const modernPieceTheme: PieceTheme = {
  id: 'modern',
  displayName: 'Modern',
  assetBasePath: 'pieces/modern',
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
    name: 'Apache License 2.0',
    author: 'Alexis Luengas',
    copyright: 'Copyright 2015 Alexis Luengas',
    sourceUrl: 'https://github.com/LexLuengas/chessnut-pieces',
    licenseFile: 'pieces/modern/LICENSE.txt',
  },
}
