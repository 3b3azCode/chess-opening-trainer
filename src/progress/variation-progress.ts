/**
 * Stage progress of a variation or a whole opening (Learn / Train / Practice), from saved progress
 * only. Pure: nothing is estimated, nothing is written.
 *
 * - A variation counts its own lines AND every nested sub-variation's lines, each line once.
 * - Learn counts every line (it can be read in the explorer). Train and Practice count the lines the
 *   trainee can play (teachable: no line where the trainee's own move is the deliberate mistake of a
 *   trap), so a variation can always be completed.
 * - done = every stage complete for every counted line. mastered comes from the SRS mastery system
 *   (every decision position mastered), never from reaching line ends.
 */
import type { LineRecord } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'
import { teachableLines } from '@/training/training.config'
import type { ScopeSelection } from '@/training/training.types'
import { scopeMastery, summaryLevel } from './mastery'
import { lineKey } from './progress.types'
import type { ProgressState } from './progress.types'

export type ProgressStage = 'learn' | 'train' | 'practice'

export interface StageCount {
  readonly done: number
  readonly total: number
}

export interface StageProgress {
  readonly learn: StageCount
  readonly train: StageCount
  readonly practice: StageCount
  /** Done stage-lines over all stage-lines, 0..1. */
  readonly ratio: number
  readonly state: 'untouched' | 'partial' | 'done'
  /** Every decision position of the scope is mastered in the spaced-repetition system. */
  readonly mastered: boolean
  /** Positions of the scope due for a spaced review now (as on the cards before). */
  readonly due: number
}

function unique(lines: readonly LineRecord[]): LineRecord[] {
  const seen = new Set<string>()
  return lines.filter((line) => (seen.has(line.id) ? false : (seen.add(line.id), true)))
}

/** Lines of a scope, nested sub-variations included, each line once. */
export function scopeLinesOnce(repertoire: RepertoireService, scope: ScopeSelection): { all: LineRecord[]; playable: LineRecord[] } {
  const all =
    scope.kind === 'variation'
      ? unique(repertoire.getLines(scope.variationId, { includeDescendants: true }))
      : unique(repertoire.getVariations().flatMap((variation) => repertoire.getLines(variation.id)))
  const playable = new Set(teachableLines(repertoire, scope, repertoire.opening.trainingSide).map((line) => line.id))
  return { all, playable: all.filter((line) => playable.has(line.id)) }
}

export function stageProgress(repertoire: RepertoireService, scope: ScopeSelection, progress: ProgressState, now: number): StageProgress {
  const openingId = repertoire.opening.id
  const { all, playable } = scopeLinesOnce(repertoire, scope)
  const key = (line: LineRecord): string => lineKey(openingId, line.id)
  const learn = { done: all.filter((line) => progress.explored[key(line)] !== undefined).length, total: all.length }
  const train = { done: playable.filter((line) => progress.learned[key(line)] !== undefined).length, total: playable.length }
  const practice = { done: playable.filter((line) => (progress.lines[key(line)]?.completions ?? 0) > 0).length, total: playable.length }
  const total = learn.total + train.total + practice.total
  const done = learn.done + train.done + practice.done
  const ratio = total === 0 ? 0 : done / total
  const mastery = scopeMastery(repertoire, scope, progress.cards, now)
  return {
    learn,
    train,
    practice,
    ratio,
    state: done === 0 ? 'untouched' : done === total ? 'done' : 'partial',
    mastered: mastery.total > 0 && summaryLevel(mastery) === 'mastered',
    due: mastery.due,
  }
}
