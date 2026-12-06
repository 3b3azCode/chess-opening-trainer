import { describe, expect, it } from 'vitest'
import type { LegalMove } from '@/chess'
import {
  annotationColorFor,
  buildSquareStyles,
  promotionPlacement,
  toBoardArrows,
  toBoardOrientation,
} from '@/components/board/board.mapping'
import { getBoardTheme } from '@/themes'
import type { Annotation } from '@/types/annotation.types'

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

describe('toBoardArrows', () => {
  it('converts arrow annotations with theme colors and ignores square marks', () => {
    const annotations: Annotation[] = [
      { kind: 'arrow', owner: 'user', from: 'e2', to: 'e4', color: 'red' },
      { kind: 'square', owner: 'user', square: 'd4', color: 'blue' },
    ]
    expect(toBoardArrows(annotations, theme)).toEqual([
      { startSquare: 'e2', endSquare: 'e4', color: theme.annotationColors.red },
    ])
  })

  it('keeps one arrow per path, preferring user over hint over engine', () => {
    const annotations: Annotation[] = [
      { kind: 'arrow', owner: 'engine', from: 'g1', to: 'f3', color: 'blue' },
      { kind: 'arrow', owner: 'hint', from: 'g1', to: 'f3', color: 'orange' },
      { kind: 'arrow', owner: 'user', from: 'g1', to: 'f3', color: 'green' },
    ]
    const arrows = toBoardArrows(annotations, theme)
    expect(arrows).toHaveLength(1)
    expect(arrows[0]?.color).toBe(theme.annotationColors.green)
  })

  it('adds the arrow being drawn and skips zero-length previews', () => {
    expect(toBoardArrows([], theme, { from: 'a2', to: 'a4', color: 'blue' })).toHaveLength(1)
    expect(toBoardArrows([], theme, { from: 'a2', to: 'a2', color: 'blue' })).toHaveLength(0)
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

  it('shows square marks, user marks winning over other owners', () => {
    const styles = buildSquareStyles(
      {
        ...empty,
        annotations: [
          { kind: 'square', owner: 'engine', square: 'c4', color: 'blue' },
          { kind: 'square', owner: 'user', square: 'c4', color: 'red' },
        ],
      },
      theme,
    )
    expect(styles.c4?.backgroundImage).toContain(theme.squareMarkColors.red)
    expect(styles.c4?.backgroundImage).not.toContain(theme.squareMarkColors.blue)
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
