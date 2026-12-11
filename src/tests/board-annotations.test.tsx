/** Lichess-style board annotations: geometry, layers, style and the overlay on the real board. */
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { arrowShape, buildAnnotationLayers, circleShape, squareCenter } from '@/components/board/annotation.shapes'
import { ChessBoard } from '@/components/board/ChessBoard'
import { useAnnotationStyleStore } from '@/stores/annotation-style.store'
import { createChessStore } from '@/stores/chess.store'
import { DEFAULT_ANNOTATION_STYLE, mergeAnnotationStyle } from '@/themes/annotation-style'
import type { Annotation } from '@/types/annotation.types'

const style = DEFAULT_ANNOTATION_STYLE

afterEach(() => useAnnotationStyleStore.getState().resetStyle())

describe('geometry', () => {
  it('maps squares to centers for both orientations', () => {
    expect(squareCenter('a1', 'w')).toEqual({ x: 0.5, y: 7.5 })
    expect(squareCenter('h8', 'w')).toEqual({ x: 7.5, y: 0.5 })
    expect(squareCenter('a1', 'b')).toEqual({ x: 7.5, y: 0.5 })
    expect(squareCenter('e4', 'b')).toEqual({ x: 3.5, y: 3.5 })
  })

  it('arrows start at the center, end their head on the target center and scale with the shaft', () => {
    const arrow = arrowShape('e2', 'e4', 'green', 'w', style)
    expect(arrow.start).toEqual({ x: 4.5, y: 6.5 })
    expect(arrow.head[0]).toEqual({ x: 4.5, y: 4.5 })
    const headWidth = Math.abs(arrow.head[1].x - arrow.head[2].x)
    expect(headWidth).toBeCloseTo(style.arrowWidth * style.headWidth)
    const headLength = arrow.head[0].y - arrow.head[1].y
    expect(Math.abs(headLength)).toBeCloseTo(style.arrowWidth * style.headLength)
    // The shaft stops inside the head, never past its tip.
    expect(arrow.shaftEnd.y).toBeGreaterThan(arrow.head[0].y)
    expect(arrow.shaftEnd.y).toBeLessThan(arrow.head[1].y)
  })

  it('diagonal and knight arrows keep a symmetric head', () => {
    const arrow = arrowShape('g1', 'f3', 'red', 'w', style)
    const d1 = Math.hypot(arrow.head[1].x - arrow.head[0].x, arrow.head[1].y - arrow.head[0].y)
    const d2 = Math.hypot(arrow.head[2].x - arrow.head[0].x, arrow.head[2].y - arrow.head[0].y)
    expect(d1).toBeCloseTo(d2)
  })

  it('circles sit inside the square with their outline', () => {
    const circle = circleShape('d5', 'blue', 'w', style)
    expect(circle.radius + style.circleWidth / 2).toBeCloseTo(0.5)
  })
})

describe('layers', () => {
  const annotations: Annotation[] = [
    { kind: 'arrow', owner: 'user', from: 'e2', to: 'e4', color: 'green' },
    { kind: 'arrow', owner: 'engine', from: 'e2', to: 'e4', color: 'blue' },
    { kind: 'square', owner: 'user', square: 'd5', color: 'red' },
    { kind: 'square', owner: 'hint', square: 'c4', color: 'blue' },
    { kind: 'arrow', owner: 'hint', from: 'g1', to: 'f3', color: 'blue' },
  ]

  it('keeps one layer per owner, user on top, and only user square marks as circles', () => {
    const layers = buildAnnotationLayers(annotations, 'w', style)
    expect(layers.map((layer) => layer.owner)).toEqual(['engine', 'hint', 'user'])
    expect(layers[1]!.circles).toHaveLength(0)
    expect(layers[2]!.circles.map((c) => c.key)).toEqual(['d5'])
    // The same path from two owners is drawn in both layers: neither hides the other.
    expect(layers[0]!.arrows[0]!.key).toBe('e2e4')
    expect(layers[2]!.arrows[0]!.key).toBe('e2e4')
  })

  it('previews a circle on the start square and an arrow elsewhere', () => {
    const circle = buildAnnotationLayers([], 'w', style, { from: 'b1', to: 'b1', color: 'green' })
    expect(circle[0]!.circles[0]!.key).toBe('b1')
    const arrow = buildAnnotationLayers([], 'w', style, { from: 'b1', to: 'c3', color: 'green' })
    expect(arrow[0]!.arrows[0]!.key).toBe('b1c3')
  })

  it('drops zero-length arrows', () => {
    expect(buildAnnotationLayers([{ kind: 'arrow', owner: 'engine', from: 'a2', to: 'a2', color: 'blue' }], 'w', style)).toEqual([])
  })
})

describe('style (prepared for Phase 8 Settings)', () => {
  it('merges partial settings and clamps unusable values', () => {
    const merged = mergeAnnotationStyle(style, { colors: { green: '#00ff00' }, opacity: 5, arrowWidth: Number.NaN })
    expect(merged.colors.green).toBe('#00ff00')
    expect(merged.colors.red).toBe(style.colors.red)
    expect(merged.opacity).toBe(1)
    expect(merged.arrowWidth).toBe(style.arrowWidth)
  })
})

describe('ChessBoard overlay', () => {
  it('draws user circles and arrows, removes them when repeated and follows the style store', () => {
    const store = createChessStore()
    render(<ChessBoard store={store} />)
    expect(screen.queryByTestId('board-annotations')).toBeNull()

    act(() => store.getState().toggleUserSquare('e4', 'red'))
    act(() => store.getState().toggleUserArrow('g1', 'f3', 'green'))
    const overlay = screen.getByTestId('board-annotations')
    const user = overlay.querySelector('g[data-owner="user"]')!
    expect(user.querySelector('circle[data-square="e4"]')).toHaveAttribute('stroke', style.colors.red)
    expect(user.querySelector('g[data-arrow="g1f3"] line')).toHaveAttribute('stroke-linecap', 'round')
    expect(user).toHaveAttribute('opacity', String(style.opacity))

    act(() => useAnnotationStyleStore.getState().setStyle({ colors: { red: '#ff0000' } }))
    expect(screen.getByTestId('board-annotations').querySelector('circle[data-square="e4"]')).toHaveAttribute('stroke', '#ff0000')

    act(() => store.getState().toggleUserSquare('e4', 'red'))
    act(() => store.getState().toggleUserArrow('g1', 'f3', 'green'))
    expect(screen.queryByTestId('board-annotations')).toBeNull()
  })

  it('a left click clears only the user layer', () => {
    const store = createChessStore()
    render(<ChessBoard store={store} />)
    act(() => {
      store.getState().setAnnotations('engine', [{ kind: 'arrow', owner: 'engine', from: 'd2', to: 'd4', color: 'blue' }])
      store.getState().toggleUserArrow('e2', 'e4', 'green')
    })
    const square = document.querySelector('[data-square="a3"]') ?? document.querySelector('#chess-board-square-a3')
    expect(square).not.toBeNull()
    fireEvent.mouseDown(square!, { button: 0 })
    const owners = [...screen.getByTestId('board-annotations').querySelectorAll('g[data-owner]')].map((g) => g.getAttribute('data-owner'))
    expect(owners).toEqual(['engine'])
  })
})
