/**
 * Framework-free zero-gravity simulation for the 3D background: chess pieces drift through a
 * box-shaped volume in front of the camera, tumble slowly on all three axes and bounce off each
 * other. Rendering (three.js) lives in backdrop.scene.ts; this file only moves numbers around,
 * so it is unit-tested without WebGL.
 */

export const PIECE_TYPES = ['K', 'Q', 'R', 'B', 'N', 'P'] as const
export type PieceType = (typeof PIECE_TYPES)[number]

export type Vec3 = [number, number, number]

export interface Body {
  type: PieceType
  /** Index into the material palette (obsidian, metal, glass...). */
  material: number
  position: Vec3
  velocity: Vec3
  /** Orientation as a quaternion [x, y, z, w]. */
  rotation: [number, number, number, number]
  /** Angular velocity in radians per second (world axes). */
  spin: Vec3
  radius: number
  scale: number
  /** Spin the body eases towards; changed now and then so poses never freeze. */
  spinTarget?: Vec3
  /** Seconds until the next gentle change of spin. */
  turnIn?: number
}

/** Visible volume: x/y half extents at the far plane z = zMin, near plane z = zMax. */
export interface Volume {
  halfWidth: number
  halfHeight: number
  zMin: number
  zMax: number
  /** Distance from the camera to the nearest plane (default 4). */
  near?: number
}

export interface World {
  volume: Volume
  bodies: Body[]
}

export interface Collision {
  point: Vec3
  strength: number
}

export type Random = () => number

/** Piece count grows with the screen area, within calm bounds. */
export function bodyCount(widthPx: number, heightPx: number): number {
  return Math.max(6, Math.min(14, Math.round((widthPx * heightPx) / 130000)))
}

function randomQuaternion(random: Random): [number, number, number, number] {
  // Uniform random rotation (Shoemake).
  const u1 = random()
  const u2 = random() * Math.PI * 2
  const u3 = random() * Math.PI * 2
  const a = Math.sqrt(1 - u1)
  const b = Math.sqrt(u1)
  return [a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3), b * Math.cos(u3)]
}

export function createWorld(volume: Volume, count: number, materials: number, random: Random = Math.random): World {
  const bodies: Body[] = []
  for (let i = 0; i < count; i++) {
    const scale = 0.85 + random() * 0.5
    const heading = random() * Math.PI * 2
    const speed = 0.07 + random() * 0.11
    bodies.push({
      type: PIECE_TYPES[i % PIECE_TYPES.length] as PieceType,
      material: i % materials,
      position: [
        (random() * 2 - 1) * volume.halfWidth,
        (random() * 2 - 1) * volume.halfHeight,
        volume.zMin + random() * (volume.zMax - volume.zMin),
      ],
      velocity: [Math.cos(heading) * speed, Math.sin(heading) * speed, (random() - 0.5) * 0.08],
      rotation: randomQuaternion(random),
      spin: [(random() - 0.5) * 0.12, (random() - 0.5) * 0.12, (random() - 0.5) * 0.08],
      spinTarget: [(random() - 0.5) * 0.12, (random() - 0.5) * 0.12, (random() - 0.5) * 0.08],
      turnIn: 4 + random() * 12,
      radius: 0.62 * scale,
      scale,
    })
  }
  return { volume, bodies }
}

/** Integrates the quaternion q by angular velocity w over dt (small-angle update, renormalised). */
export function integrateRotation(q: [number, number, number, number], w: Vec3, dt: number): void {
  const [x, y, z, s] = q
  const hx = w[0] * dt * 0.5
  const hy = w[1] * dt * 0.5
  const hz = w[2] * dt * 0.5
  q[0] = x + hx * s + hy * z - hz * y
  q[1] = y + hy * s + hz * x - hx * z
  q[2] = z + hz * s + hx * y - hy * x
  q[3] = s - hx * x - hy * y - hz * z
  const length = Math.hypot(q[0], q[1], q[2], q[3]) || 1
  q[0] /= length
  q[1] /= length
  q[2] /= length
  q[3] /= length
}

/**
 * Advances the world by dt seconds (clamped). Returns the collisions of this step so the
 * renderer can emit sparks where pieces touched.
 */
export function stepWorld(world: World, dtSeconds: number, random: Random = Math.random): Collision[] {
  const dt = Math.min(Math.max(dtSeconds, 0), 0.05)
  const { volume, bodies } = world
  const collisions: Collision[] = []

  for (const body of bodies) {
    body.position[0] += body.velocity[0] * dt
    body.position[1] += body.velocity[1] * dt
    body.position[2] += body.velocity[2] * dt
    integrateRotation(body.rotation, body.spin, dt)

    // Depth stays inside the volume (soft bounce); x/y wrap so pieces drift out and back in.
    if (body.position[2] < volume.zMin) {
      body.position[2] = volume.zMin
      body.velocity[2] = Math.abs(body.velocity[2])
    } else if (body.position[2] > volume.zMax) {
      body.position[2] = volume.zMax
      body.velocity[2] = -Math.abs(body.velocity[2])
    }
    // The visible half-width grows with distance from the camera (perspective).
    const near = volume.near ?? 4
    const depth = (volume.zMax + near - body.position[2]) / (volume.zMax + near - volume.zMin)
    const hw = volume.halfWidth * depth + body.radius * 2
    const hh = volume.halfHeight * depth + body.radius * 2
    if (body.position[0] < -hw) body.position[0] = hw
    else if (body.position[0] > hw) body.position[0] = -hw
    if (body.position[1] < -hh) body.position[1] = hh
    else if (body.position[1] > hh) body.position[1] = -hh
  }

  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i] as Body
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j] as Body
      const dx = b.position[0] - a.position[0]
      const dy = b.position[1] - a.position[1]
      const dz = b.position[2] - a.position[2]
      const min = a.radius + b.radius
      const distSq = dx * dx + dy * dy + dz * dz
      if (distSq === 0 || distSq >= min * min) continue
      const dist = Math.sqrt(distSq)
      const n: Vec3 = [dx / dist, dy / dist, dz / dist]
      const overlap = (min - dist) / 2
      for (let k = 0; k < 3; k++) {
        a.position[k] = (a.position[k] as number) - (n[k] as number) * overlap
        b.position[k] = (b.position[k] as number) + (n[k] as number) * overlap
      }
      const approach =
        (a.velocity[0] - b.velocity[0]) * n[0] + (a.velocity[1] - b.velocity[1]) * n[1] + (a.velocity[2] - b.velocity[2]) * n[2]
      if (approach <= 0) continue
      // Slightly inelastic (restitution 0.9): gentle knocks, never a pinball.
      const ma = a.scale ** 3
      const mb = b.scale ** 3
      const impulse = (1.9 * approach) / (ma + mb)
      for (let k = 0; k < 3; k++) {
        a.velocity[k] = (a.velocity[k] as number) - impulse * mb * (n[k] as number)
        b.velocity[k] = (b.velocity[k] as number) + impulse * ma * (n[k] as number)
      }
      // A knock adds a little tumble perpendicular to the contact normal.
      a.spin[0] += n[1] * approach * 0.6
      a.spin[1] -= n[0] * approach * 0.6
      b.spin[0] -= n[1] * approach * 0.6
      b.spin[1] += n[0] * approach * 0.6
      collisions.push({
        point: [a.position[0] + n[0] * a.radius, a.position[1] + n[1] * a.radius, a.position[2] + n[2] * a.radius],
        strength: Math.min(1, approach / 0.4),
      })
    }
  }

  for (const body of bodies) {
    // Every few seconds a piece picks a new, gentle tumble and eases into it, so its pose keeps
    // changing without any sudden jerk. Knocks from collisions fade back towards that tumble.
    if (body.turnIn !== undefined && body.spinTarget !== undefined) {
      body.turnIn -= dt
      if (body.turnIn <= 0) {
        const strong = random() < 0.25
        const amount = strong ? 0.5 : 0.16
        body.spinTarget = [(random() - 0.5) * amount, (random() - 0.5) * amount, (random() - 0.5) * amount * 0.7]
        body.turnIn = 6 + random() * 14
      }
      const ease = Math.min(1, 0.35 * dt)
      for (let k = 0; k < 3; k++) body.spin[k] = (body.spin[k] as number) + ((body.spinTarget[k] as number) - (body.spin[k] as number)) * ease
    } else {
      const spinDamp = 1 - 0.08 * dt
      body.spin[0] *= spinDamp
      body.spin[1] *= spinDamp
      body.spin[2] *= spinDamp
    }
    const speed = Math.hypot(body.velocity[0], body.velocity[1], body.velocity[2])
    if (speed > 0.3) {
      const damp = 1 - 0.4 * dt
      body.velocity[0] *= damp
      body.velocity[1] *= damp
      body.velocity[2] *= damp
    }
  }
  return collisions
}
