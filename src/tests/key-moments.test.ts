import { describe, expect, it } from 'vitest'
import { pickKeyMoments } from '@/features/review/keyMoments'
import type { ReviewedMove, ReviewResult } from '@/review/review.types'

const move = (ply: number, category: ReviewedMove['category'], cpLoss: number | null, before = 0, after = 0): ReviewedMove =>
  ({
    ply,
    category,
    cpLoss,
    san: `m${ply}`,
    color: ply % 2 === 1 ? 'w' : 'b',
    moveNumber: Math.ceil(ply / 2),
    evalBefore: { kind: 'cp', cp: before },
    evalAfter: { kind: 'cp', cp: after },
  }) as unknown as ReviewedMove

const result = (moves: ReviewedMove[]) => ({ moves }) as unknown as ReviewResult

describe('pickKeyMoments', () => {
  it('ranks brilliant > blunder > miss > mistake > great, then by size, and returns them in game order', () => {
    const moves = [
      move(1, 'book', null),
      move(2, 'mistake', 150),
      move(3, 'best', 0),
      move(4, 'blunder', 600),
      move(5, 'great', 0, 20, 320),
      move(6, 'inaccuracy', 60),
      move(7, 'miss', 250),
      move(8, 'mistake', 120),
    ]
    expect(pickKeyMoments(result(moves)).map((m) => m.ply)).toEqual([2, 4, 7, 8])
  })

  it('returns nothing for a game without turning points', () => {
    expect(pickKeyMoments(result([move(1, 'best', 0), move(2, 'good', 20)]))).toEqual([])
  })
})
