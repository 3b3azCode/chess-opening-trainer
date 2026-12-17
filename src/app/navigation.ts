import {
  Activity,
  BookOpen,
  GraduationCap,
  House,
  Puzzle,
  Settings,
  Swords,
  Target,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
  description: string
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'Home', icon: House, description: 'Overview and quick start.' },
  { path: '/openings', label: 'Openings', icon: BookOpen, description: 'Opening library and variation tree.' },
  { path: '/learn', label: 'Train', icon: GraduationCap, description: 'Play an opening line move by move, with arrows and help.' },
  { path: '/practice', label: 'Practice', icon: Target, description: 'Play your lines from memory and track your recall.' },
  { path: '/puzzles', label: 'Puzzles', icon: Puzzle, description: 'Tactics from your openings, taken from real games.' },
  { path: '/play', label: 'Play', icon: Swords, description: 'Play a full game against the computer.' },
  { path: '/analysis', label: 'Analysis', icon: Activity, description: 'Import games and review them move by move with Stockfish.' },
  { path: '/progress', label: 'My Progress', icon: TrendingUp, description: 'Accuracy, mastery and spaced repetition.' },
  { path: '/settings', label: 'Settings', icon: Settings, description: 'Board, engine and training preferences.' },
] as const

/** Sections listed in the navigation (sidebar and mobile menu). */
export function inNavigation(path: string): boolean {
  return path === '/' || path === '/settings' || NAV_GROUPS.some((group) => group.paths.includes(path))
}
/**
 * Navigation layout shared by the desktop sidebar and the mobile drawer: Home alone, two labelled groups, Settings last.
 * Practice has no entry of its own since Puzzles took its place (2026-12-15); it is reached from Home, the opening
 * pages and the review reminders.
 */
export const NAV_GROUPS: readonly { key: 'train' | 'play'; paths: readonly string[] }[] = [
  { key: 'train', paths: ['/openings', '/learn', '/puzzles'] },
  { key: 'play', paths: ['/play', '/analysis', '/progress'] },
]
