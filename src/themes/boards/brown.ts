import type { BoardTheme } from '../theme.types'
import { greenBoardTheme } from './green'

/** Warm wood tones. Highlights are translucent overlays, so they are shared with the green board. */
export const brownBoardTheme: BoardTheme = {
  ...greenBoardTheme,
  id: 'brown',
  displayName: 'Brown',
  light: '#eddcc0',
  dark: '#a87c58',
}
