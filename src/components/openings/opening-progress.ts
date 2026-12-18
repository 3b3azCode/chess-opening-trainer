/** Stage progress hook and the Resume link target (see OpeningProgress.tsx). */
import { useMemo } from 'react'
import type { RepertoireService } from '@/openings/repertoire.service'
import { stageProgress } from '@/progress/variation-progress'
import type { StageProgress } from '@/progress/variation-progress'
import { useProgressStore } from '@/stores/progress.store'
import type { ResumePoint } from '@/stores/resume.store'
import { configToParams, defaultConfig, scopeToParam } from '@/training/training.config'
import type { ScopeSelection } from '@/training/training.types'
import { explorerPath } from './labels'

export function useStageProgress(repertoire: RepertoireService, scope: ScopeSelection): StageProgress {
  const progress = useProgressStore((state) => state.progress)
  const key = scopeToParam(scope)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the scope is keyed by its URL form
  return useMemo(() => stageProgress(repertoire, scope, progress, Date.now()), [repertoire, key, progress])
}

/** Where Resume goes: the explorer at the same move (Learn), else the same line or variation again. */
export function resumeHref(repertoire: RepertoireService, point: ResumePoint): string {
  const { opening } = repertoire
  if (point.stage === 'learn') {
    const base = explorerPath(opening.id, point.variationId, point.lineId ?? undefined)
    return point.lineId === null || point.ply <= 0 ? base : `${base}&ply=${point.ply}`
  }
  const mode = point.stage === 'train' ? 'learn' : 'drill'
  const params = configToParams({
    ...defaultConfig(opening.id, mode, opening.trainingSide),
    scope: { kind: 'variation', variationId: point.variationId },
    ...(point.stage === 'train' && point.lineId !== null ? { lineId: point.lineId } : {}),
  })
  params.set('run', '1')
  return `/${point.stage === 'train' ? 'learn' : 'practice'}?${params.toString()}`
}

