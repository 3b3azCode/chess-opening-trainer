import type { BoardTheme } from '../theme.types'
import { greenBoardTheme } from './green'

/** Neutral gray. Highlights are translucent overlays, so they are shared with the green board. */
export const grayBoardTheme: BoardTheme = {
  ...greenBoardTheme,
  id: 'gray',
  displayName: 'Gray',
  light: '#dddfe1',
  dark: '#878d95',
}
