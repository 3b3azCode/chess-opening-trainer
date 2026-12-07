/**
 * Framework-free simulation for the animated background: chess pieces drifting in zero gravity
 * plus dust and spark particles. Rendering lives in the React component; this file only moves
 * things, so it can be unit-tested without a canvas.
 */

export const PIECE_TYPES = ['K', 'Q', 'R', 'B', 'N', 'P'] as const
export type PieceType = (typeof PIECE_TYPES)[number]

/** Three depth layers: far pieces are small, slow, faint and blurred; near ones the opposite. */
export const LAYERS = [
  { scale: 0.45, speed: 0.45, alpha: 0.55 },
  { scale: 0.72, speed: 0.7, alpha: 0.8 },
  { scale: 1, speed: 1, alpha: 1 },
] as const
export type LayerIndex = 0 | 1 | 2

export interface FloatingPiece {
  type: PieceType
  layer: LayerIndex
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  /** Collision radius in CSS pixels (about 40% of the drawn size). */
  radius: number
  size: number
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  /** Sparks come from collisions; dust floats all the time. */
  kind: 'dust' | 'spark'
  twinkle: number
}

export interface Scene {
  width: number
  height: number
  pieces: FloatingPiece[]
  particles: Particle[]
}

export type Random = () => number

const TAU = Math.PI * 2

/** Piece and dust counts scale with the area so small screens stay calm and cheap. */
export function sceneCounts(width: number, height: number): { pieces: number; dust: number } {
  const area = Math.max(0, width * height)
  return {
    pieces: Math.max(5, Math.min(16, Math.round(area / 90000))),
    dust: Math.max(18, Math.min(70, Math.round(area / 22000))),
  }
}

export function createScene(width: number, height: number, random: Random = Math.random): Scene {
  const counts = sceneCounts(width, height)
  const pieces: FloatingPiece[] = []
  for (let i = 0; i < counts.pieces; i++) {
    // Most pieces sit far away; only a few come close, which keeps the foreground quiet.
    const roll = random()
    const layer: LayerIndex = roll < 0.45 ? 0 : roll < 0.82 ? 1 : 2
    const base = LAYERS[layer]
    const size = (70 + random() * 70) * base.scale
    const heading = random() * TAU
    const speed = (6 + random() * 10) * base.speed
    pieces.push({
      type: PIECE_TYPES[i % PIECE_TYPES.length] as PieceType,
      layer,
      x: random() * width,
      y: random() * height,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      angle: (random() - 0.5) * 0.8,
      spin: (random() - 0.5) * 0.12 * base.speed,
      radius: size * 0.4,
      size,
    })
  }
  const particles: Particle[] = []
  for (let i = 0; i < counts.dust; i++) particles.push(makeDust(width, height, random, true))
  return { width, height, pieces, particles }
}

function makeDust(width: number, height: number, random: Random, anywhere: boolean): Particle {
  const maxLife = 8 + random() * 10
  return {
    x: random() * width,
    y: anywhere ? random() * height : height + 10,
    vx: (random() - 0.5) * 4,
    vy: -(3 + random() * 7),
    life: anywhere ? random() * maxLife : maxLife,
    maxLife,
    size: 0.6 + random() * 1.6,
    kind: 'dust',
    twinkle: random() * TAU,
  }
}

/** Keeps the scene when the viewport changes size: positions are rescaled, nothing is recreated. */
export function resizeScene(scene: Scene, width: number, height: number): void {
  if (scene.width > 0 && scene.height > 0) {
    const sx = width / scene.width
    const sy = height / scene.height
    for (const piece of scene.pieces) {
      piece.x *= sx
      piece.y *= sy
    }
    for (const particle of scene.particles) {
      particle.x *= sx
      particle.y *= sy
    }
  }
  scene.width = width
  scene.height = height
}

const MAX_SPARKS = 60

/** Advances the simulation by dt seconds (clamped so a background tab does not teleport pieces). */
export function stepScene(scene: Scene, dtSeconds: number, random: Random = Math.random): void {
  const dt = Math.min(Math.max(dtSeconds, 0), 0.05)
  const { width, height, pieces } = scene

  for (const piece of pieces) {
    piece.x += piece.vx * dt
    piece.y += piece.vy * dt
    piece.angle += piece.spin * dt
    // Wrap around with a margin so pieces glide out of view before reappearing.
    const margin = piece.size
    if (piece.x < -margin) piece.x = width + margin
    else if (piece.x > width + margin) piece.x = -margin
    if (piece.y < -margin) piece.y = height + margin
    else if (piece.y > height + margin) piece.y = -margin
  }

  // Elastic collisions, only between pieces of the same depth layer (others pass "behind").
  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i] as FloatingPiece
    for (let j = i + 1; j < pieces.length; j++) {
      const b = pieces[j] as FloatingPiece
      if (a.layer !== b.layer) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const min = a.radius + b.radius
      const distSq = dx * dx + dy * dy
      if (distSq === 0 || distSq >= min * min) continue
      const dist = Math.sqrt(distSq)
      const nx = dx / dist
      const ny = dy / dist
      const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      // Separate overlapping pieces either way, but only bounce when they are moving together.
      const overlap = (min - dist) / 2
      a.x -= nx * overlap
      a.y -= ny * overlap
      b.x += nx * overlap
      b.y += ny * overlap
      if (approach <= 0) continue
      const ma = a.radius * a.radius
      const mb = b.radius * b.radius
      const impulse = (2 * approach) / (ma + mb)
      a.vx -= impulse * mb * nx
      a.vy -= impulse * mb * ny
      b.vx += impulse * ma * nx
      b.vy += impulse * ma * ny
      // A collision nudges the spin too, so it reads as a real knock.
      a.spin -= approach * 0.004
      b.spin += approach * 0.004
      emitSparks(scene, a.x + nx * a.radius, a.y + ny * a.radius, a.layer, random)
    }
  }

  for (const piece of pieces) {
    // Gentle damping of spin keeps knocked pieces from whirling forever.
    piece.spin *= 1 - 0.15 * dt
  }

  const next: Particle[] = []
  for (const particle of scene.particles) {
    particle.life -= dt
    particle.x += particle.vx * dt
    particle.y += particle.vy * dt
    particle.twinkle += dt * 2
    if (particle.kind === 'spark') {
      particle.vx *= 1 - 1.8 * dt
      particle.vy *= 1 - 1.8 * dt
    }
    if (particle.life > 0 && particle.y > -20) next.push(particle)
    else if (particle.kind === 'dust') next.push(makeDust(width, height, random, false))
  }
  scene.particles = next
}

function emitSparks(scene: Scene, x: number, y: number, layer: LayerIndex, random: Random): void {
  const sparks = scene.particles.reduce((count, p) => count + (p.kind === 'spark' ? 1 : 0), 0)
  const amount = Math.min(10, MAX_SPARKS - sparks)
  const scale = LAYERS[layer].scale
  for (let i = 0; i < amount; i++) {
    const heading = random() * TAU
    const speed = (20 + random() * 50) * scale
    const maxLife = 0.6 + random() * 0.7
    scene.particles.push({
      x,
      y,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      life: maxLife,
      maxLife,
      size: (1 + random() * 1.5) * scale + 0.5,
      kind: 'spark',
      twinkle: 0,
    })
  }
}
