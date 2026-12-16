/**
 * Theme registry types. Purely presentational: nothing here knows chess rules.
 */
import type { AnnotationColor } from '@/types/annotation.types'

export type PieceColorCode = 'w' | 'b'
export type PieceTypeCode = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P'

/** e.g. "wK", "bN". Same format react-chessboard uses for `pieceType`. */
export type PieceCode = `${PieceColorCode}${PieceTypeCode}`

export interface AssetLicense {
  readonly name: string
  readonly author: string
  readonly copyright: string
  readonly sourceUrl: string
  /** Path (under public/) of the bundled license text. */
  readonly licenseFile: string
}

export type PieceThemeId = 'cburnett' | 'modern' | 'mpchess' | 'rhosgfx'

export interface PieceTheme {
  readonly id: PieceThemeId
  readonly displayName: string
  /** Directory under public/, without leading or trailing slash. */
  readonly assetBasePath: string
  /** File name (inside assetBasePath) for every piece. */
  readonly pieces: Readonly<Record<PieceCode, string>>
  readonly license: AssetLicense
}

export type BoardThemeId = 'green' | 'brown' | 'blue' | 'gray'

export interface BoardTheme {
  readonly id: BoardThemeId
  readonly displayName: string
  readonly light: string
  readonly dark: string
  /** Overlay colors, composed on top of the square color (see highlight.ts). */
  readonly selected: string
  readonly lastMove: string
  readonly check: string
  /** Dot on empty legal destinations. */
  readonly legalMoveDot: string
  /** Ring on legal capture destinations. */
  readonly legalCaptureRing: string
  /**
   * Square fills for app-owned marks (training hints, explorer marks). User marks are drawn as
   * circles and arrows with the annotation style (annotation-style.ts), not with these.
   */
  readonly squareMarkColors: Readonly<Record<AnnotationColor, string>>
}
