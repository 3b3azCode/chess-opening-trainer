/** Shared look of the rows in the desktop sidebar and the phone drawer. Icons take their colour from the row. */
const ROW =
  'group relative flex items-center gap-3 rounded-md text-sm outline-none transition-[background-color,color] duration-200 focus-visible:ring-2 focus-visible:ring-accent'
const ACTIVE = 'nav-active font-semibold text-fg [&_svg]:text-accent'
const IDLE = 'font-medium text-fg-muted hover:bg-fg/6 hover:text-fg'

/** Desktop rows are a little lower on short screens, so Settings stays in view. */
export const SIDEBAR_ROW = 'h-10 px-3 [@media(max-height:780px)]:h-9'

export function navRow(isActive: boolean, size = SIDEBAR_ROW): string {
  return `${ROW} ${size} ${isActive ? ACTIVE : IDLE}`
}

export const NAV_ICON = 'size-5 shrink-0 transition-colors duration-200'
