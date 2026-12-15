import { describe, expect, it } from 'vitest'
import { inNavigation, NAV_GROUPS, NAV_ITEMS } from '@/app/navigation'

describe('navigation', () => {
  it('defines the required sections in order', () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual([
      'Home',
      'Openings',
      'Learn',
      'Practice',
      'Puzzles',
      'Play',
      'Analysis',
      'My Progress',
      'Settings',
    ])
  })

  it('lists Puzzles in place of Practice; Practice keeps its route', () => {
    expect(NAV_GROUPS[0]!.paths).toEqual(['/openings', '/learn', '/puzzles'])
    expect(inNavigation('/practice')).toBe(false)
    expect(inNavigation('/puzzles')).toBe(true)
    expect(inNavigation('/settings')).toBe(true)
  })

  it('uses unique paths', () => {
    const paths = NAV_ITEMS.map((i) => i.path)
    expect(new Set(paths).size).toBe(paths.length)
  })
})