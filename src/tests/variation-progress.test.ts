import { describe, expect, it } from 'vitest'
import { getRepertoire } from '@/openings/repertoire.registry'
import { EMPTY_PROGRESS } from '@/progress/progress.types'
import type { ProgressState } from '@/progress/progress.types'
import { scopeLinesOnce, stageProgress } from '@/progress/variation-progress'
import { resumeHref } from '@/components/openings/opening-progress'

const repertoire = getRepertoire('italian-game')!
const key = (id: string) => `italian-game|${id}`
const parent = repertoire.getVariations().find((variation) => repertoire.getChildren(variation.id).length > 0)!
const all = (variationId: string) => scopeLinesOnce(repertoire, { kind: 'variation', variationId })

function withStages(lineIds: readonly string[], stages: { learn?: boolean; train?: boolean; practice?: boolean }): ProgressState {
  const marks = Object.fromEntries(lineIds.map((id) => [key(id), 1]))
  return {
    ...EMPTY_PROGRESS,
    explored: stages.learn === true ? marks : {},
    learned: stages.train === true ? marks : {},
    lines: stages.practice === true ? Object.fromEntries(lineIds.map((id) => [key(id), { completions: 1, lastCompletedAt: 1 }])) : {},
  }
}

describe('variation progress from real lines', () => {
  it('counts a variation with its nested sub-variations, each line once', () => {
    const { all: lines } = all(parent.id)
    expect(new Set(lines.map((line) => line.id)).size).toBe(lines.length)
    for (const child of repertoire.getChildren(parent.id)) {
      for (const line of repertoire.getLines(child.id)) expect(lines.map((item) => item.id)).toContain(line.id)
    }
    // The whole opening: every line once.
    const opening = scopeLinesOnce(repertoire, { kind: 'all' }).all
    expect(opening).toHaveLength(repertoire.coverage().lines)
  })

  it('is untouched, partial or done from saved stages only; nothing is guessed', () => {
    const scope = { kind: 'variation' as const, variationId: parent.id }
    expect(stageProgress(repertoire, scope, EMPTY_PROGRESS, 0)).toMatchObject({ state: 'untouched', ratio: 0, mastered: false })
    const { all: lines, playable } = all(parent.id)
    const learnedOne = stageProgress(repertoire, scope, withStages([lines[0]!.id], { learn: true }), 0)
    expect(learnedOne.state).toBe('partial')
    expect(learnedOne.learn).toEqual({ done: 1, total: lines.length })
    expect(learnedOne.ratio).toBeCloseTo(1 / (lines.length + 2 * playable.length))
    const everything = stageProgress(repertoire, scope, withStages(lines.map((line) => line.id), { learn: true, train: true, practice: true }), 0)
    expect(everything).toMatchObject({ state: 'done', ratio: 1 })
    // Reaching every line end is not mastery: that needs the spaced-repetition cards.
    expect(everything.mastered).toBe(false)
  })

  it('resumes the explorer at the saved move, and Train / Practice on the same line or variation', () => {
    const line = repertoire.getLines(parent.id, { includeDescendants: true })[0]!
    expect(resumeHref(repertoire, { variationId: parent.id, lineId: line.id, stage: 'learn', ply: 7, at: 1 })).toBe(
      `/openings/italian-game/explore?variation=${parent.id}&line=${line.id}&ply=7`,
    )
    expect(resumeHref(repertoire, { variationId: parent.id, lineId: line.id, stage: 'train', ply: 0, at: 1 })).toMatch(new RegExp(`^/learn\\?.*line=${line.id.replace(/\./g, '\\.')}.*run=1`))
    expect(resumeHref(repertoire, { variationId: parent.id, lineId: null, stage: 'practice', ply: 0, at: 1 })).toMatch(/^\/practice\?.*mode=drill.*run=1/)
  })
})
