import { describe, expect, it } from 'vitest'
import { getRepertoire } from '@/openings/repertoire.registry'
import { EMPTY_PROGRESS } from '@/progress/progress.types'
import { learnedCount, nextUnlearnedLine, variationLines } from '@/training/next-step'

const repertoire = getRepertoire('italian-game')!
const variationId = 'italian.giuoco-piano.classical'
const lines = variationLines(repertoire, variationId)
const learned = (...indexes: number[]) => ({
  ...EMPTY_PROGRESS,
  explored: Object.fromEntries(indexes.map((index) => [`italian-game|${lines[index]!.id}`, 1])),
})

describe('next step after a stage', () => {
  it('suggests the next line not learned yet, after the current one, never the current one', () => {
    expect(nextUnlearnedLine(repertoire, EMPTY_PROGRESS, variationId, lines[0]!.id)?.id).toBe(lines[1]!.id)
    expect(nextUnlearnedLine(repertoire, learned(1, 2), variationId, lines[0]!.id)?.id).toBe(lines[3]!.id)
    // From the last line it wraps to the first unlearned one.
    const last = lines.length - 1
    expect(nextUnlearnedLine(repertoire, learned(0), variationId, lines[last]!.id)?.id).toBe(lines[1]!.id)
    // With no current line (a variation-wide session), the first unlearned line.
    expect(nextUnlearnedLine(repertoire, learned(0), variationId, null)?.id).toBe(lines[1]!.id)
  })

  it('has nothing to suggest when every other line is learned, and counts what is', () => {
    const all = lines.map((_, index) => index)
    expect(nextUnlearnedLine(repertoire, learned(...all.slice(1)), variationId, lines[0]!.id)).toBeNull()
    expect(learnedCount(repertoire, learned(0, 2), variationId)).toEqual({ learned: 2, total: lines.length })
  })
})
