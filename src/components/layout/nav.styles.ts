/** Shared look of the rows in the desktop sidebar and the phone drawer. Icons take their colour from the row. */
const ROW =
  'group relative flex items-center gap-3 rounded-md text-sm outline-none transition-[background-color,color] duration-200 focus-visible:ring-2 focus-visible:ring-accent'
const ACTIVE = 'nav-active font-semibold text-fg [&_svg]:text-accent'
const IDLE = 'font-medium text-fg-muted hover:bg-fg/8 hover:text-fg'

/** Rows get lower on short screens, so Settings stays in view. */
const SHORT = 'h-10 [@media(max-height:780px)]:h-9'
/** Icons only (collapsed): larger tabs and icons. */
const RAIL_ROW = `${SHORT} justify-center [@media(min-height:861px)]:h-12`
/** Labels from lg up, icons only below it. */
const WIDE_ROW = `${SHORT} max-lg:justify-center max-lg:[@media(min-height:861px)]:h-12 lg:px-3`

export function navRow(isActive: boolean, size: string): string {
  return `${ROW} ${size} ${isActive ? ACTIVE : IDLE}`
}

export const sidebarRow = (isActive: boolean, wide: boolean): string => navRow(isActive, wide ? WIDE_ROW : RAIL_ROW)

export const NAV_ICON = 'size-5 shrink-0 stroke-[1.75] transition-colors duration-200'
export const sidebarIcon = (wide: boolean): string =>
  `shrink-0 transition-colors duration-200 ${wide ? 'size-6 stroke-2 lg:size-5 lg:stroke-[1.75]' : 'size-6 stroke-2'}`
