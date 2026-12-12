import type { BoardThemeId, PieceThemeId } from '@/themes/theme.types'
import type { AnnotationColor } from '@/types/annotation.types'

/** Settings page. The shape is the contract for other locales. */
export const settingsEn = {
  title: 'Settings',
  subtitle: 'Every change applies at once and is saved automatically.',
  savedAccount: 'These settings follow your account to your other devices.',
  savedDevice: 'These settings are saved in this browser.',
  preview: {
    title: 'Live preview',
    hint: 'This is a real board: move the pieces, or right-click and drag to draw.',
    reset: 'Reset preview',
  },
  appearance: {
    title: 'Appearance',
    theme: 'Theme',
    dark: 'Dark',
    light: 'Light',
    language: 'Language',
    backdrop: 'Flying pieces on Home',
    backdropHint: 'The animated 3D background of the home page.',
  },
  board: {
    title: 'Board and pieces',
    colors: 'Board colors',
    themes: { green: 'Green', brown: 'Brown', blue: 'Blue', gray: 'Gray' } as Record<BoardThemeId, string>,
    pieces: 'Piece set',
    pieceSets: { cburnett: 'Classic', modern: 'Modern' } as Record<PieceThemeId, string>,
    coordinates: 'Coordinates',
    coordinatesHint: 'Letters and numbers along the edge of the board.',
    legalMoves: 'Legal move dots',
    legalMovesHint: 'Show where the selected piece can go.',
  },
  arrows: {
    title: 'Arrows and circles',
    hint: 'Right-click a square for a circle, right-click and drag for an arrow.',
    colors: {
      green: { name: 'Green', use: 'Right-click' },
      red: { name: 'Red', use: 'Shift + right-click' },
      orange: { name: 'Orange', use: 'Ctrl + right-click' },
      blue: { name: 'Blue', use: 'Alt + right-click, and Stockfish arrows' },
    } as Record<AnnotationColor, { name: string; use: string }>,
    opacity: 'Opacity',
    arrowWidth: 'Arrow thickness',
    circleWidth: 'Circle thickness',
    reset: 'Reset arrows and circles',
  },
  sound: {
    title: 'Sound',
    pieces: 'Piece sounds',
    piecesHint: 'Moves, captures, checks and castling.',
  },
}

export type SettingsMessages = typeof settingsEn
