/**
 * The dragged piece is a position: fixed overlay. If the page wrapper keeps an animated transform
 * after its entrance, the overlay is measured from the wrapper (right of the sidebar) and the piece
 * cannot reach the left files. jsdom has no layout, so the rule itself is checked.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(path.resolve('src/styles/index.css'), 'utf8')

describe('page entrance animation', () => {
  it('does not hold its transform after it ends', () => {
    const rule = /\.page-enter\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(rule).toContain('animation: page-enter')
    expect(rule).not.toMatch(/\b(both|forwards)\b/)
  })
})
