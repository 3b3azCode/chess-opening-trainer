/**
 * One colour per section, so its icon can be told apart at a glance (home cards, panels).
 * Page headers stay green (the accent); these tints are for icons only, never for text or buttons.
 * Learn (sky) and Practice (rose) match the Learn and Practice buttons of the opening pages.
 */
export const FEATURE_TINT = {
  '/openings': '#a78bfa',
  '/learn': '#0ea5e9',
  '/practice': '#f43f5e',
  '/puzzles': '#e879f9',
  '/play': '#fb923c',
  '/analysis': '#2dd4bf',
  '/progress': '#fbbf24',
  '/settings': '#94a3b8',
} as const satisfies Record<string, string>

export function featureTint(path: string): string | undefined {
  return (FEATURE_TINT as Record<string, string>)[path]
}
