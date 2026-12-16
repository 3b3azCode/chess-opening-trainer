import type { BoardThemeId, PieceThemeId } from '@/themes/theme.types'
import type { AnnotationColor } from '@/types/annotation.types'

const sessions = (n: number): string => `${n} ${n === 1 ? 'session' : 'sessions'}`
const positions = (n: number): string => `${n} reviewed ${n === 1 ? 'position' : 'positions'}`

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
    pieceSets: { cburnett: 'Classic', modern: 'Modern', mpchess: 'Sharp', rhosgfx: 'Soft' } as Record<PieceThemeId, string>,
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
  engine: {
    title: 'Stockfish engine',
    hint: 'Saved on this device only, because the right values depend on its processor and memory.',
    threads: 'Threads',
    threadsHint: (max: number) => `More is faster; fewer keeps the computer cool and quiet. This device can use up to ${max}.`,
    singleThread: 'This browser runs Stockfish on one thread.',
    hash: 'Hash memory',
    hashHint: 'Memory for positions already searched. More helps deep analysis.',
    lines: 'Lines shown',
    standardDepth: 'Standard depth',
    deepDepth: 'Deep depth',
    depthHint: 'Lines and depth apply to live analysis. Game review and training feedback use their own fixed depth, so results stay comparable.',
    reset: 'Reset engine settings',
  },
  sound: {
    title: 'Sound',
    pieces: 'Piece sounds',
    piecesHint: 'Moves, captures, checks and castling.',
  },
  data: {
    title: 'Training progress',
    hint: 'Sessions, review schedule, mastery and learned lines.',
    none: 'No training progress yet.',
    size: (s: number, p: number) => `${sessions(s)} and ${positions(p)}.`,
    export: 'Export to a file',
    import: 'Import a file',
    importHint: 'Importing adds to what you have. It never removes or lowers progress.',
    exported: (file: string) => `Saved as ${file}.`,
    imported: (s: number, p: number) => `Imported: ${sessions(s)} added, ${positions(p)} updated.`,
    importedNothing: 'You already have everything in this file.',
    skipped: (n: number) => `${n} damaged ${n === 1 ? 'entry was' : 'entries were'} skipped.`,
    errors: {
      unreadable: 'The file could not be read. Choose it again.',
      'too-large': 'This file is too large to be a progress file.',
      'not-progress': 'This is not a progress file from this app.',
      'newer-version': 'This file comes from a newer version of the app. Reload the page to update, then try again.',
      empty: 'This file has no usable progress in it.',
      storage: 'The browser has no space left, so nothing was imported.',
    },
    reset: 'Delete progress',
    confirmTitle: 'Delete all training progress?',
    confirmAccount: 'It is deleted from your account and from all your devices. This cannot be undone, so export a file first if you may want it back.',
    confirmDevice: 'It is deleted from this browser. This cannot be undone, so export a file first if you may want it back.',
    confirmKept: 'Reviewed games and settings stay.',
    cancel: 'Cancel',
    confirm: 'Delete progress',
    deleting: 'Deleting…',
    resetDone: 'Your training progress was deleted.',
    resetFailed: 'Your progress was not deleted.',
  },
}

export type SettingsMessages = typeof settingsEn
