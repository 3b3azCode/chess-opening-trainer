import type { PieceTheme } from '../theme.types'

/** RhosGFX set (CC0 1.0), recoloured and shaded for this project. See THIRD_PARTY_NOTICES.md. */
export const rhosgfxPieceTheme: PieceTheme = {
  id: 'rhosgfx',
  displayName: 'RhosGFX',
  assetBasePath: 'pieces/rhosgfx',
  pieces: {
    wK: 'wK.svg', wQ: 'wQ.svg', wR: 'wR.svg', wB: 'wB.svg', wN: 'wN.svg', wP: 'wP.svg',
    bK: 'bK.svg', bQ: 'bQ.svg', bR: 'bR.svg', bB: 'bB.svg', bN: 'bN.svg', bP: 'bP.svg',
  },
  license: {
    name: 'CC0 1.0 Universal',
    author: 'RhosGFX',
    copyright: 'RhosGFX (dedicated to the public domain under CC0 1.0)',
    sourceUrl: 'https://github.com/lichess-org/lila/tree/347ae4a24e764efe40ed436bf7df4f2c10cd2691/public/piece/rhosgfx',
    licenseFile: 'pieces/rhosgfx/LICENSE.txt',
  },
}

