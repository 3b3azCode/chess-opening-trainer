import { describe, expect, it } from 'vitest'
import { NAV_ITEMS } from '@/app/navigation'

describe('navigation', () => {
  it('defines the required sections in order', () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual([
      'Home',
      'Openings',
      'Learn',
      'Practice',
      'Play',
      'Analysis',
      'My Progress',
      'Settings',
    ])
  })

  it('uses unique paths', () => {
    const paths = NAV_ITEMS.map((i) => i.path)
    expect(new Set(paths).size).toBe(paths.length)
  })
})