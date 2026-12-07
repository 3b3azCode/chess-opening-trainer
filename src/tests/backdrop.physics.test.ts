import { describe, expect, it } from 'vitest'
import { createScene, resizeScene, sceneCounts, stepScene } from '@/backdrop/backdrop.physics'
import type { FloatingPiece, Scene } from '@/backdrop/backdrop.physics'

/** Deterministic pseudo-random numbers so the tests do not flake. */
function seeded(seed = 1): () => number {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

const piece = (over: Partial<FloatingPiece>): FloatingPiece => ({
  type: 'N',
  layer: 2,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  angle: 0,
  spin: 0,
  radius: 20,
  size: 50,
  ...over,
})

describe('backdrop physics', () => {
  it('scales the number of pieces and dust with the area, within bounds', () => {
    expect(sceneCounts(390, 844).pieces).toBeGreaterThanOrEqual(5)
    expect(sceneCounts(3840, 2160).pieces).toBeLessThanOrEqual(16)
    expect(sceneCounts(1920, 1080).dust).toBeLessThanOrEqual(70)
  })

  it('creates pieces inside the viewport', () => {
    const scene = createScene(1200, 800, seeded())
    expect(scene.pieces.length).toBe(sceneCounts(1200, 800).pieces)
    for (const p of scene.pieces) {
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(1200)
    }
  })

  it('bounces two approaching pieces of the same layer, conserving momentum, and emits sparks', () => {
    const scene: Scene = { width: 500, height: 500, pieces: [piece({ x: 100, y: 100, vx: 30 }), piece({ x: 138, y: 100, vx: -30 })], particles: [] }
    stepScene(scene, 0.016, seeded())
    const [a, b] = scene.pieces as [FloatingPiece, FloatingPiece]
    expect(a.vx).toBeLessThan(0)
    expect(b.vx).toBeGreaterThan(0)
    expect(a.vx + b.vx).toBeCloseTo(0, 6)
    expect(scene.particles.some((p) => p.kind === 'spark')).toBe(true)
  })

  it('lets pieces on different layers pass each other', () => {
    const scene: Scene = { width: 500, height: 500, pieces: [piece({ x: 100, y: 100, vx: 30, layer: 0 }), piece({ x: 110, y: 100, vx: -30, layer: 2 })], particles: [] }
    stepScene(scene, 0.016, seeded())
    expect(scene.pieces[0]?.vx).toBe(30)
    expect(scene.particles).toHaveLength(0)
  })

  it('wraps pieces that leave the screen and clamps long frames', () => {
    const scene: Scene = { width: 300, height: 300, pieces: [piece({ x: 349, y: 150, vx: 100 })], particles: [] }
    stepScene(scene, 5, seeded())
    expect(scene.pieces[0]?.x).toBe(-50)
  })

  it('rescales positions on resize', () => {
    const scene: Scene = { width: 100, height: 100, pieces: [piece({ x: 50, y: 25 })], particles: [] }
    resizeScene(scene, 200, 400)
    expect(scene.pieces[0]).toMatchObject({ x: 100, y: 100 })
  })
})
