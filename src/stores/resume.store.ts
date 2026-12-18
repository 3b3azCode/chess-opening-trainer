/**
 * Where the trainee last was in each opening (key cot.resume, per account like the other local data):
 * the variation, the line, the stage (Learn in the explorer, Train, Practice) and the move shown.
 * The opening page highlights that variation and its Resume action restores it: the explorer opens
 * the same line at the same move; Train and Practice start the same line or variation again (a
 * running session cannot be resumed mid-way).
 * Device-local on purpose: it changes on every move, and the stage progress itself is what syncs.
 */
import { createStore } from 'zustand/vanilla'
import { useStore } from 'zustand'
import { onStorageScopeChange, scopedKey } from '@/storage/storage-scope'
import type { ProgressStage } from '@/progress/variation-progress'

export const RESUME_KEY = 'cot.resume'

export interface ResumePoint {
  readonly variationId: string
  readonly lineId: string | null
  readonly stage: ProgressStage
  /** Moves shown on the board (Learn), 0 at the line's start. */
  readonly ply: number
  readonly at: number
}

type Points = Readonly<Record<string, ResumePoint>>

function isPoint(value: unknown): value is ResumePoint {
  if (typeof value !== 'object' || value === null) return false
  const point = value as Partial<ResumePoint>
  return (
    typeof point.variationId === 'string' &&
    (point.lineId === null || typeof point.lineId === 'string') &&
    (point.stage === 'learn' || point.stage === 'train' || point.stage === 'practice') &&
    typeof point.ply === 'number' &&
    typeof point.at === 'number'
  )
}

function read(): Points {
  try {
    const parsed = JSON.parse(localStorage.getItem(scopedKey(RESUME_KEY)) ?? '{}') as Record<string, unknown>
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, ResumePoint] => isPoint(entry[1])))
  } catch {
    return {}
  }
}

interface ResumeState {
  readonly points: Points
  record: (openingId: string, point: Omit<ResumePoint, 'at'>, at?: number) => void
  reload: () => void
}

export const resumeStore = createStore<ResumeState>()((set, get) => ({
  points: read(),
  record: (openingId, point, at = Date.now()) => {
    const previous = get().points[openingId]
    if (previous !== undefined && previous.variationId === point.variationId && previous.lineId === point.lineId && previous.stage === point.stage && previous.ply === point.ply) return
    const points = { ...get().points, [openingId]: { ...point, at } }
    try {
      localStorage.setItem(scopedKey(RESUME_KEY), JSON.stringify(points))
    } catch {
      // Storage full: kept for this visit.
    }
    set({ points })
  },
  reload: () => set({ points: read() }),
}))

onStorageScopeChange(() => resumeStore.getState().reload())

export function useResumePoint(openingId: string): ResumePoint | null {
  return useStore(resumeStore, (state) => state.points[openingId] ?? null)
}
