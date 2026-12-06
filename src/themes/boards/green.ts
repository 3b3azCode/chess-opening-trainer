import type { BoardTheme } from '../theme.types'

/**
 * Default green board. `light` / `dark` must match the design tokens
 * --color-board-light / --color-board-dark in src/styles/index.css
 * (enforced by themes.test.ts).
 */
export const greenBoardTheme: BoardTheme = {
  id: 'green',
  displayName: 'Green',
  light: '#eeeed2',
  dark: '#769656',
  selected: 'rgba(255, 255, 51, 0.5)',
  lastMove: 'rgba(255, 255, 51, 0.4)',
  check: 'rgba(224, 93, 85, 0.85)',
  legalMoveDot: 'rgba(0, 0, 0, 0.14)',
  legalCaptureRing: 'rgba(0, 0, 0, 0.14)',
  annotationColors: {
    green: 'rgba(21, 120, 27, 0.8)',
    red: 'rgba(224, 93, 85, 0.8)',
    orange: 'rgba(230, 162, 60, 0.8)',
    blue: 'rgba(52, 120, 200, 0.8)',
  },
  squareMarkColors: {
    green: 'rgba(21, 120, 27, 0.5)',
    red: 'rgba(224, 93, 85, 0.6)',
    orange: 'rgba(230, 162, 60, 0.6)',
    blue: 'rgba(52, 120, 200, 0.5)',
  },
}
