/**
 * What to suggest after a stage (learning flow redesign): learn the NEXT UNLEARNED line before
 * training or practising anything new. Suggestions only: nothing here moves the user anywhere, and
 * every line and stage stays freely selectable.
 *
 * "Learned" is the Learn stage (the line was read to its end in the explorer, ProgressState.explored).
 */
import type { LineRecord } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'
import { lineKey } from '@/progress/progress.types'
import type { ProgressState } from '@/progress/progress.types'

/** The lines a variation teaches: its own, or its descendants' when it has none (as in the explorer). */
export function variationLines(repertoire: RepertoireService, variationId: string): readonly LineRecord[] {
  const own = repertoire.getLines(variationId)
  return own.length > 0 ? own : repertoire.getLines(variationId, { includeDescendants: true })
}

export function isLineLearned(progress: ProgressState, openingId: string, lineId: string): boolean {
  return progress.explored[lineKey(openingId, lineId)] !== undefined
}

/**
 * The next line of the variation not learned yet, looking after `currentLineId` first and then from
 * the start (never the current line itself). null when every other line is learned.
 */
export function nextUnlearnedLine(
  repertoire: RepertoireService,
  progress: ProgressState,
  variationId: string,
  currentLineId: string | null,
): LineRecord | null {
  const lines = variationLines(repertoire, variationId)
  const at = currentLineId === null ? -1 : lines.findIndex((line) => line.id === currentLineId)
  const ordered = [...lines.slice(at + 1), ...lines.slice(0, Math.max(0, at))]
  return ordered.find((line) => line.id !== currentLineId && !isLineLearned(progress, repertoire.opening.id, line.id)) ?? null
}

/** Lines learned in the variation, and how many it has. */
export function learnedCount(repertoire: RepertoireService, progress: ProgressState, variationId: string): { learned: number; total: number } {
  const lines = variationLines(repertoire, variationId)
  return { learned: lines.filter((line) => isLineLearned(progress, repertoire.opening.id, line.id)).length, total: lines.length }
}

/** Learn / Train / Practice done for one line, from saved progress. */
export function lineStages(progress: ProgressState, openingId: string, lineId: string): Record<'learn' | 'train' | 'practice', boolean> {
  const key = lineKey(openingId, lineId)
  return { learn: progress.explored[key] !== undefined, train: progress.learned[key] !== undefined, practice: (progress.lines[key]?.completions ?? 0) > 0 }
}

/** How many of a variation's lines are done at each stage. */
export function stageCounts(
  repertoire: RepertoireService,
  progress: ProgressState,
  variationId: string,
): { readonly learn: number; readonly train: number; readonly practice: number; readonly total: number } {
  const lines = variationLines(repertoire, variationId)
  const stages = lines.map((line) => lineStages(progress, repertoire.opening.id, line.id))
  return {
    learn: stages.filter((done) => done.learn).length,
    train: stages.filter((done) => done.train).length,
    practice: stages.filter((done) => done.practice).length,
    total: lines.length,
  }
}
