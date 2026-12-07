import {
  Activity,
  BookOpen,
  GraduationCap,
  House,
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
  /** Implementation phase in which this section becomes functional. */
  phase: number
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'Home', icon: House, description: 'Overview and quick start.', phase: 1 },
  { path: '/openings', label: 'Openings', icon: BookOpen, description: 'Opening library and variation tree.', phase: 4 },
  { path: '/learn', label: 'Learn', icon: GraduationCap, description: 'Guided lessons with explanations.', phase: 5 },
  { path: '/practice', label: 'Practice', icon: Target, description: 'Hint-based practice, drills and mixed challenges.', phase: 5 },
  { path: '/play', label: 'Play', icon: Swords, description: 'Play a full game against the computer.', phase: 9 },
  { path: '/analysis', label: 'Analysis', icon: Activity, description: 'Import games and review them move by move with Stockfish.', phase: 6 },
  { path: '/progress', label: 'My Progress', icon: TrendingUp, description: 'Accuracy, mastery and spaced repetition.', phase: 7 },
  { path: '/settings', label: 'Settings', icon: Settings, description: 'Board, engine and training preferences.', phase: 8 },
] as const