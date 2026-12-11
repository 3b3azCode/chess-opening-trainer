import { describe, expect, it } from 'vitest'
import type { LegalMove } from '@/chess'
import {
  annotationColorFor,
  buildSquareStyles,
  promotionPlacement,
  toBoardOrientation,
} from '@/components/board/board.mapping'
import { getBoardTheme } from '@/themes'

const theme = getBoardTheme()
const NO_MODS = { shiftKey: false, ctrlKey: false, altKey: false }

function legal(to: LegalMove['to'], captured?: LegalMove['captured']): LegalMove {
  return {
    from: 'e2',
    to,
    san: 'x',
    uci: 'x',
    piece: 'p',
    isEnPassant: false,
    isCastle: false,
    ...(captured !== undefined ? { captured } : {}),
  }
}

describe('toBoardOrientation', () => {
  it('maps chess colors to react-chessboard orientations', () => {
    expect(toBoardOrientation('w')).toBe('white')
    expect(toBoardOrientation('b')).toBe('black')
  })
})

describe('annotationColorFor', () => {
  it('maps modifier keys to the four annotation colors', () => {
    expect(annotationColorFor(NO_MODS)).toBe('green')
    expect(annotationColorFor({ ...NO_MODS, shiftKey: true })).toBe('red')
    expect(annotationColorFor({ ...NO_MODS, ctrlKey: true })).toBe('orange')
    expect(annotationColorFor({ ...NO_MODS, altKey: true })).toBe('blue')
  })
})

describe('buildSquareStyles', () => {
  const empty = {
    selectedSquare: null,
    lastMove: null,
    checkSquare: null,
    legalTargets: [],
    annotations: [],
  }

  it('returns no styles when nothing is highlighted', () => {
    expect(buildSquareStyles(empty, theme)).toEqual({})
  })

  it('uses translucent overlay layers, never replacing the square color', () => {
    const styles = buildSquareStyles(
      { ...empty, selectedSquare: 'e2', lastMove: { from: 'd7', to: 'd5' } },
      theme,
    )
    expect(styles.e2?.backgroundImage).toContain(theme.selected)
    expect(styles.d5?.backgroundImage).toContain(theme.lastMove)
    expect(styles.e2?.backgroundColor).toBeUndefined()
  })

  it('check wins over last move on the same square', () => {
    const styles = buildSquareStyles(
      { ...empty, lastMove: { from: 'f1', to: 'e1' }, checkSquare: 'e1' },
      theme,
    )
    expect(styles.e1?.backgroundImage).toContain(theme.check)
    expect(styles.e1?.backgroundImage).not.toContain(theme.lastMove)
  })

  it('draws dots for quiet targets and rings for captures, on top of the fill', () => {
    const styles = buildSquareStyles(
      {
        ...empty,
        lastMove: { from: 'd7', to: 'd5' },
        legalTargets: [legal('e4'), legal('d5', 'p')],
      },
      theme,
    )
    expect(styles.e4?.backgroundImage).toMatch(/^radial-gradient\(circle, rgba\(0, 0, 0, 0\.14\) 25%/)
    const d5 = styles.d5?.backgroundImage ?? ''
    expect(d5.indexOf('transparent 79%')).toBeLessThan(d5.indexOf(theme.lastMove))
  })

  it('fills app square marks (earlier owner wins) but never the user\'s marks', () => {
    const styles = buildSquareStyles(
      {
        ...empty,
        annotations: [
          { kind: 'square', owner: 'engine', square: 'c4', color: 'blue' },
          { kind: 'square', owner: 'hint', square: 'c4', color: 'red' },
          { kind: 'square', owner: 'user', square: 'f6', color: 'green' },
        ],
      },
      theme,
    )
    expect(styles.c4?.backgroundImage).toContain(theme.squareMarkColors.red)
    expect(styles.c4?.backgroundImage).not.toContain(theme.squareMarkColors.blue)
    // User marks are circles in the annotation overlay, not square backgrounds.
    expect(styles.f6).toBeUndefined()
  })
})

describe('promotionPlacement', () => {
  it('places White promotion at the top for a White-oriented board', () => {
    expect(promotionPlacement('a8', 'w', 'w')).toEqual({ column: 0, fromTop: true })
  })

  it('mirrors columns and rank for a flipped board', () => {
    expect(promotionPlacement('a8', 'w', 'b')).toEqual({ column: 7, fromTop: false })
    expect(promotionPlacement('h1', 'b', 'b')).toEqual({ column: 0, fromTop: true })
    expect(promotionPlacement('c1', 'b', 'w')).toEqual({ column: 2, fromTop: false })
  })
})
