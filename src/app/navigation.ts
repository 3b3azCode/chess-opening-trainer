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
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'Home', icon: House, description: 'Overview and quick start.' },
  { path: '/openings', label: 'Openings', icon: BookOpen, description: 'Opening library and variation tree.' },
  { path: '/learn', label: 'Learn', icon: GraduationCap, description: 'Guided lessons with explanations.' },
  { path: '/practice', label: 'Practice', icon: Target, description: 'Hint-based practice, drills and mixed challenges.' },
  { path: '/play', label: 'Play', icon: Swords, description: 'Play a full game against the computer.' },
  { path: '/analysis', label: 'Analysis', icon: Activity, description: 'Import games and review them move by move with Stockfish.' },
  { path: '/progress', label: 'My Progress', icon: TrendingUp, description: 'Accuracy, mastery and spaced repetition.' },
  { path: '/settings', label: 'Settings', icon: Settings, description: 'Board, engine and training preferences.' },
] as const
/** Navigation layout shared by the desktop sidebar and the mobile drawer: Home alone, two labelled groups, Settings last. */
export const NAV_GROUPS: readonly { key: 'train' | 'play'; paths: readonly string[] }[] = [
  { key: 'train', paths: ['/openings', '/learn', '/practice'] },
  { key: 'play', paths: ['/play', '/analysis', '/progress'] },
]
