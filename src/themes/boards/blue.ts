import type { BoardTheme } from '../theme.types'
import { greenBoardTheme } from './green'

/** Cool blue. Highlights are translucent overlays, so they are shared with the green board. */
export const blueBoardTheme: BoardTheme = {
  ...greenBoardTheme,
  id: 'blue',
  displayName: 'Blue',
  light: '#e4eaf1',
  dark: '#6d8eb0',
}
