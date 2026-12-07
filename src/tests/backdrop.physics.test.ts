import { describe, expect, it } from 'vitest'
import { bodyCount, createWorld, integrateRotation, stepWorld } from '@/backdrop/backdrop.physics'
import type { Body, Volume, World } from '@/backdrop/backdrop.physics'

const VOLUME: Volume = { halfWidth: 9, halfHeight: 5, zMin: -16, zMax: -3 }

function seeded(seed = 7): () => number {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

const body = (over: Partial<Body>): Body => ({
  type: 'K',
  material: 0,
  position: [0, 0, -8],
  velocity: [0, 0, 0],
  rotation: [0, 0, 0, 1],
  spin: [0, 0, 0],
  radius: 0.6,
  scale: 1,
  ...over,
})

describe('backdrop 3D physics', () => {
  it('keeps the piece count calm and proportional to the screen', () => {
    expect(bodyCount(390, 844)).toBe(6)
    expect(bodyCount(3840, 2160)).toBe(14)
  })

  it('creates bodies inside the volume with unit quaternions', () => {
    const world = createWorld(VOLUME, 10, 4, seeded())
    expect(world.bodies).toHaveLength(10)
    for (const b of world.bodies) {
      expect(b.position[2]).toBeGreaterThanOrEqual(VOLUME.zMin)
      expect(b.position[2]).toBeLessThanOrEqual(VOLUME.zMax)
      expect(Math.hypot(...b.rotation)).toBeCloseTo(1, 6)
      expect(b.material).toBeLessThan(4)
    }
  })

  it('bounces approaching pieces, conserves momentum for equal masses and reports the contact', () => {
    const world: World = { volume: VOLUME, bodies: [body({ position: [-0.55, 0, -8], velocity: [0.3, 0, 0] }), body({ position: [0.55, 0, -8], velocity: [-0.3, 0, 0] })] }
    const collisions = stepWorld(world, 0.016)
    const [a, b] = world.bodies as [Body, Body]
    expect(a.velocity[0]).toBeLessThan(0)
    expect(b.velocity[0]).toBeGreaterThan(0)
    expect(a.velocity[0] + b.velocity[0]).toBeCloseTo(0, 6)
    expect(collisions).toHaveLength(1)
    expect(collisions[0]?.strength).toBeGreaterThan(0)
  })

  it('does not bounce pieces that are already separating', () => {
    const world: World = { volume: VOLUME, bodies: [body({ position: [-0.5, 0, -8], velocity: [-0.2, 0, 0] }), body({ position: [0.5, 0, -8], velocity: [0.2, 0, 0] })] }
    expect(stepWorld(world, 0.016)).toHaveLength(0)
  })

  it('keeps depth inside the volume and clamps long frames', () => {
    const world: World = { volume: VOLUME, bodies: [body({ position: [0, 0, -3.01], velocity: [0, 0, 5] })] }
    stepWorld(world, 10)
    const b = world.bodies[0] as Body
    expect(b.position[2]).toBe(VOLUME.zMax)
    expect(b.velocity[2]).toBeLessThan(0)
  })

  it('rotates around the spin axis and stays normalised', () => {
    const q: [number, number, number, number] = [0, 0, 0, 1]
    for (let i = 0; i < 100; i++) integrateRotation(q, [0, Math.PI, 0], 0.01)
    // Half a turn about Y: quaternion close to (0, 1, 0, 0) up to sign.
    expect(Math.abs(q[1])).toBeCloseTo(1, 2)
    expect(Math.hypot(...q)).toBeCloseTo(1, 6)
  })
})
