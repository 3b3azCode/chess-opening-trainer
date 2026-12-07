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
  /** Full-colour illustration (public/icons/nav, Microsoft Fluent Emoji, MIT). */
  image: string
  description: string
  /** Implementation phase in which this section becomes functional. */
  phase: number
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'Home', icon: House, image: '/icons/nav/home.svg', description: 'Overview and quick start.', phase: 1 },
  { path: '/openings', label: 'Openings', icon: BookOpen, image: '/icons/nav/openings.svg', description: 'Opening library and variation tree.', phase: 4 },
  { path: '/learn', label: 'Learn', icon: GraduationCap, image: '/icons/nav/learn.svg', description: 'Guided lessons with explanations.', phase: 5 },
  { path: '/practice', label: 'Practice', icon: Target, image: '/icons/nav/practice.svg', description: 'Hint-based practice, drills and mixed challenges.', phase: 5 },
  { path: '/play', label: 'Play', icon: Swords, image: '/icons/nav/play.svg', description: 'Play a full game against the computer.', phase: 9 },
  { path: '/analysis', label: 'Analysis', icon: Activity, image: '/icons/nav/analysis.svg', description: 'Import games and review them move by move with Stockfish.', phase: 6 },
  { path: '/progress', label: 'My Progress', icon: TrendingUp, image: '/icons/nav/progress.svg', description: 'Accuracy, mastery and spaced repetition.', phase: 7 },
  { path: '/settings', label: 'Settings', icon: Settings, image: '/icons/nav/settings.svg', description: 'Board, engine and training preferences.', phase: 8 },
] as const