/** Line icons for opening data. Opening data itself only names an icon, so it stays free of UI code. */
import {
  BookOpen,
  ChessKnight,
  ChessPawn,
  ChessRook,
  Compass,
  DoorOpen,
  FlagTriangleRight,
  Landmark,
  Repeat2,
  ShieldCheck,
  Split,
  Star,
  Swords,
  Target,
  TriangleAlert,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { CategoryIcon, EndpointKind, LineKind, RepertoireTrack } from '@/openings/opening.types'

export const CATEGORY_ICONS: Readonly<Record<CategoryIcon, LucideIcon>> = {
  book: BookOpen,
  rook: ChessRook,
  landmark: Landmark,
  knight: ChessKnight,
  pawn: ChessPawn,
  compass: Compass,
}

export const LINE_KIND_ICONS: Readonly<Record<LineKind, LucideIcon>> = {
  principal: Star,
  alternative: Split,
  'opponent-branch': ChessPawn,
  trap: TriangleAlert,
}

export const ENDPOINT_ICONS: Readonly<Record<EndpointKind, LucideIcon>> = {
  'strategic-goal': Target,
  'tactical-result': Zap,
  'outside-repertoire': DoorOpen,
  transposition: Repeat2,
  'theory-limit': FlagTriangleRight,
}

export const TRACK_ICONS: Readonly<Record<RepertoireTrack, LucideIcon>> = { main: ShieldCheck, aggressive: Swords }
