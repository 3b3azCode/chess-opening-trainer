import { describe, expect, it } from 'vitest'
import { badgeArtwork, CLASSIFICATION_BADGES } from '@/themes/classification'
import type { BadgeKind } from '@/training/move-classification.types'

const luminance = (hex: string): number => {
  const channel = (start: number): number => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

describe('move badges', () => {
  const kinds = Object.keys(CLASSIFICATION_BADGES) as BadgeKind[]

  it('the white shape stands out from every badge colour (3:1)', () => {
    for (const kind of kinds) expect(1.05 / (luminance(CLASSIFICATION_BADGES[kind].background) + 0.05), kind).toBeGreaterThanOrEqual(3)
  })

  it('every badge is a valid SVG image, and no two categories of a review look the same', () => {
    const drawn = kinds.filter((kind) => kind !== 'pending')
    for (const kind of drawn) {
      const svg = decodeURIComponent(badgeArtwork(kind).slice('data:image/svg+xml,'.length))
      const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
      expect(parsed.querySelector('parsererror'), kind).toBeNull()
      expect(parsed.querySelector('g')?.childElementCount, kind).toBeGreaterThan(0)
    }
    expect(new Set(drawn.map(badgeArtwork)).size).toBe(drawn.length)
  })
})
