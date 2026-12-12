/**
 * three.js renderer for the animated background. Loaded lazily (dynamic import) so three.js
 * never weighs on the first paint or the engine start-up.
 *
 * Models: "A Beautiful Game" (ASWF / MaterialX project, glTF conversion by Ed Mackey, CC BY 4.0),
 * reduced to geometry only in public/backdrop/chess-pieces.glb; see public/backdrop/LICENSE.txt.
 * Materials are our own physically based obsidian, chrome, emerald glass, brass and porcelain.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { bodyCount, createWorld, PIECE_TYPES, stepWorld } from './backdrop.physics'
import type { Body, PieceType, Volume, World } from './backdrop.physics'

export type BackdropTheme = 'dark' | 'light'

export interface BackdropOptions {
  theme: BackdropTheme
  reducedMotion: boolean
  /** While Stockfish is busy the scene drops to a lower frame rate to leave the CPU to it. */
  isEngineBusy: () => boolean
}

export interface BackdropHandle {
  setTheme: (theme: BackdropTheme) => void
  dispose: () => void
}

const MODEL_URL = '/backdrop/chess-pieces.glb'
const FOV = 38
// Pieces live 13 to 30 units from the camera: far enough to read as background, not foreground.
const VOLUME: Volume = { halfWidth: 18, halfHeight: 10, zMin: -30, zMax: -13, near: 13 }
const CAMERA_Z = VOLUME.zMax + (VOLUME.near ?? 4)
const KING_HEIGHT = 1.45
const DUST = 160
const STARS = 420
const SPARKS = 120

interface ThemeLook {
  exposure: number
  environment: number
  fog: number
  fogDensity: number
  hemi: [number, number, number]
  key: [number, number]
  rim: [number, number]
  fill: [number, number]
  dust: number
  dustOpacity: number
  star: number
  starOpacity: number
  spark: number
  blending: THREE.Blending
  materials: () => THREE.Material[]
}

const LOOKS: Record<BackdropTheme, ThemeLook> = {
  dark: {
    exposure: 1.05,
    environment: 0.55,
    fog: 0x0f1115,
    fogDensity: 0.03,
    hemi: [0x2a3550, 0x050608, 0.5],
    key: [0xfff1dc, 2.6],
    rim: [0x4cd08a, 4.5],
    fill: [0x6d6ff5, 1.8],
    dust: 0x9fe6c0,
    dustOpacity: 0.45,
    star: 0xe6f2ff,
    starOpacity: 0.8,
    spark: 0x7cf0b0,
    blending: THREE.AdditiveBlending,
    materials: () => [
      // Obsidian: near-black volcanic glass with a sharp clear coat.
      new THREE.MeshPhysicalMaterial({ color: 0x0b0d12, metalness: 0.15, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.4, sheenColor: new THREE.Color(0x284a3c) }),
      // Polished gunmetal chrome.
      new THREE.MeshPhysicalMaterial({ color: 0xaeb6c2, metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
      // Emerald glass (no transmission pass: reflections plus partial opacity keep it cheap).
      new THREE.MeshPhysicalMaterial({ color: 0x1f9d63, metalness: 0.1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.62, emissive: 0x0a3a24, emissiveIntensity: 0.6 }),
      // Aged brass.
      new THREE.MeshPhysicalMaterial({ color: 0xc69a4a, metalness: 1, roughness: 0.32, clearcoat: 0.3 }),
    ],
  },
  light: {
    exposure: 1.1,
    environment: 1,
    fog: 0xf3f5f8,
    fogDensity: 0.03,
    hemi: [0xffffff, 0xc9d2de, 1.1],
    key: [0xffffff, 2.2],
    rim: [0x1a9a5f, 2.2],
    fill: [0x9db4ff, 0.9],
    dust: 0x1a9a5f,
    dustOpacity: 0.3,
    star: 0x4a5568,
    starOpacity: 0.45,
    spark: 0x1a9a5f,
    blending: THREE.NormalBlending,
    materials: () => [
      // Glazed porcelain.
      new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, metalness: 0, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
      // Mirror chrome.
      new THREE.MeshPhysicalMaterial({ color: 0xc7ced8, metalness: 1, roughness: 0.14 }),
      // Emerald glass.
      new THREE.MeshPhysicalMaterial({ color: 0x0f7a48, metalness: 0.1, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.82 }),
      // Obsidian, for contrast on the bright background.
      new THREE.MeshPhysicalMaterial({ color: 0x1a1d24, metalness: 0.2, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }),
    ],
  },
}

function dotTexture(): THREE.Texture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx !== null) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * Stars are only 2-3 px wide: a mipmapped soft dot averages out to a near-invisible smear at
 * that size, so they get a solid-core disc sampled without mipmaps.
 */
function starTexture(): THREE.Texture {
  const size = 16
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx !== null) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.55, 'rgba(255,255,255,0.85)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.generateMipmaps = false
  texture.minFilter = THREE.LinearFilter
  return texture
}

/** Centres each piece on its own bounding box and scales the set so the king is KING_HEIGHT tall. */
function prepareGeometries(root: THREE.Object3D): Map<PieceType, THREE.BufferGeometry> {
  const raw = new Map<PieceType, THREE.BufferGeometry>()
  root.updateMatrixWorld(true)
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    // Pawns are two primitives (body and top) of one mesh: walk up to the named node.
    let node: THREE.Object3D | null = mesh
    while (node !== null && !(PIECE_TYPES as readonly string[]).includes(node.name)) node = node.parent
    if (node === null) return
    const type = node.name as PieceType
    const geometry = mesh.geometry.clone()
    geometry.applyMatrix4(mesh.matrixWorld)
    // Quantized attributes are fine for rendering, but merging needs plain floats.
    for (const name of ['position', 'normal']) {
      const attribute = geometry.getAttribute(name)
      if (attribute !== undefined) {
        const plain = new THREE.BufferAttribute(new Float32Array(attribute.count * 3), 3)
        for (let i = 0; i < attribute.count; i++) plain.setXYZ(i, attribute.getX(i), attribute.getY(i), attribute.getZ(i))
        geometry.setAttribute(name, plain)
      }
    }
    const existing = raw.get(type)
    raw.set(type, existing === undefined ? geometry : mergeTwo(existing, geometry))
  })
  const king = raw.get('K')
  king?.computeBoundingBox()
  const kingHeight = king?.boundingBox ? king.boundingBox.max.y - king.boundingBox.min.y : 1
  const factor = KING_HEIGHT / (kingHeight || 1)
  for (const geometry of raw.values()) {
    geometry.computeBoundingBox()
    const center = new THREE.Vector3()
    geometry.boundingBox?.getCenter(center)
    geometry.translate(-center.x, -center.y, -center.z)
    geometry.scale(factor, factor, factor)
    geometry.computeBoundingSphere()
  }
  return raw
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry()
  const offset = a.getAttribute('position').count
  for (const name of ['position', 'normal']) {
    const left = a.getAttribute(name).array as Float32Array
    const right = b.getAttribute(name).array as Float32Array
    const joined = new Float32Array(left.length + right.length)
    joined.set(left)
    joined.set(right, left.length)
    merged.setAttribute(name, new THREE.BufferAttribute(joined, 3))
  }
  const ia = a.getIndex()
  const ib = b.getIndex()
  if (ia !== null && ib !== null) {
    const indices = new Uint32Array(ia.count + ib.count)
    for (let i = 0; i < ia.count; i++) indices[i] = ia.getX(i)
    for (let i = 0; i < ib.count; i++) indices[ia.count + i] = ib.getX(i) + offset
    merged.setIndex(new THREE.BufferAttribute(indices, 1))
  }
  return merged
}

export async function createBackdropScene(canvas: HTMLCanvasElement, options: BackdropOptions): Promise<BackdropHandle> {
  // Rendered at (at most) 1x: the scene is soft background, and this keeps the GPU cost low.
  const dpr = Math.min(window.devicePixelRatio || 1, 1)
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(dpr)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 80)
  camera.position.set(0, 0, CAMERA_Z)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = environment

  const hemi = new THREE.HemisphereLight()
  const key = new THREE.DirectionalLight()
  key.position.set(-6, 8, 6)
  const rim = new THREE.DirectionalLight()
  rim.position.set(7, 3, -12)
  const fill = new THREE.DirectionalLight()
  fill.position.set(-8, -5, 2)
  scene.add(hemi, key, rim, fill)

  const gltf = await new GLTFLoader().loadAsync(MODEL_URL)
  const geometries = prepareGeometries(gltf.scene)

  let look = LOOKS[options.theme]
  let materials = look.materials()
  const world: World = createWorld(VOLUME, bodyCount(canvas.clientWidth, canvas.clientHeight), materials.length)
  const meshes = world.bodies.map((body) => {
    const mesh = new THREE.Mesh(geometries.get(body.type), materials[body.material])
    mesh.scale.setScalar(body.scale)
    scene.add(mesh)
    return mesh
  })

  // Dust: slow motes through the whole volume.
  const dot = dotTexture()
  const dustPositions = new Float32Array(DUST * 3)
  const dustSpeed = new Float32Array(DUST)
  for (let i = 0; i < DUST; i++) {
    dustPositions[i * 3] = (Math.random() * 2 - 1) * VOLUME.halfWidth * 1.4
    dustPositions[i * 3 + 1] = (Math.random() * 2 - 1) * VOLUME.halfHeight * 1.4
    dustPositions[i * 3 + 2] = VOLUME.zMin + Math.random() * (VOLUME.zMax - VOLUME.zMin + 2)
    dustSpeed[i] = 0.05 + Math.random() * 0.12
  }
  const dustGeometry = new THREE.BufferGeometry()
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
  const dustMaterial = new THREE.PointsMaterial({ size: 0.13, map: dot, transparent: true, depthWrite: false, sizeAttenuation: true })
  const dust = new THREE.Points(dustGeometry, dustMaterial)
  scene.add(dust)

  // Starfield: two sheets of tiny points far behind the pieces, twinkling in opposite phase.
  // Sizes are in pixels (no attenuation: at this distance attenuated points shrink below a
  // pixel). Not fogged, so they stay crisp pin-pricks behind the hazy pieces (that contrast sells depth).
  const star = starTexture()
  const starSheets = [2, 3].map((size) => {
    const positions = new Float32Array(STARS * 3)
    for (let i = 0; i < STARS; i++) {
      positions[i * 3] = (Math.random() * 2 - 1) * 34
      positions[i * 3 + 1] = (Math.random() * 2 - 1) * 19
      positions[i * 3 + 2] = -36 - Math.random() * 8
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = new THREE.PointsMaterial({ size, map: star, transparent: true, depthWrite: false, sizeAttenuation: false, fog: false, toneMapped: false })
    const points = new THREE.Points(geometry, material)
    scene.add(points)
    return { geometry, material, points }
  })

  // Sparks: a fixed pool, reused on every collision.
  const sparkPositions = new Float32Array(SPARKS * 3)
  const sparkVelocity = new Float32Array(SPARKS * 3)
  const sparkLife = new Float32Array(SPARKS)
  const sparkGeometry = new THREE.BufferGeometry()
  sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3))
  const sparkMaterial = new THREE.PointsMaterial({ size: 0.2, map: dot, transparent: true, depthWrite: false, sizeAttenuation: true })
  const sparks = new THREE.Points(sparkGeometry, sparkMaterial)
  sparks.frustumCulled = false
  scene.add(sparks)
  let nextSpark = 0

  const applyLook = (): void => {
    renderer.toneMappingExposure = look.exposure
    scene.environmentIntensity = look.environment
    scene.fog = new THREE.FogExp2(look.fog, look.fogDensity)
    hemi.color.set(look.hemi[0])
    hemi.groundColor.set(look.hemi[1])
    hemi.intensity = look.hemi[2]
    key.color.set(look.key[0])
    key.intensity = look.key[1]
    rim.color.set(look.rim[0])
    rim.intensity = look.rim[1]
    fill.color.set(look.fill[0])
    fill.intensity = look.fill[1]
    dustMaterial.color.set(look.dust)
    dustMaterial.opacity = look.dustOpacity
    dustMaterial.blending = look.blending
    sparkMaterial.color.set(look.spark)
    sparkMaterial.blending = look.blending
    for (const sheet of starSheets) {
      sheet.material.color.set(look.star)
      sheet.material.blending = look.blending
      sheet.material.needsUpdate = true
    }
    dustMaterial.needsUpdate = true
    sparkMaterial.needsUpdate = true
  }
  applyLook()

  // Pointer parallax: the camera leans a little towards the cursor.
  const pointer = { x: 0, y: 0 }
  const onPointer = (event: PointerEvent): void => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1
  }
  window.addEventListener('pointermove', onPointer, { passive: true })

  const resize = (): void => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (width === 0 || height === 0) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    // Fit the volume to the far plane of the current viewport.
    const far = CAMERA_Z - VOLUME.zMin
    world.volume.halfHeight = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * far
    world.volume.halfWidth = world.volume.halfHeight * camera.aspect
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)

  const syncMeshes = (): void => {
    world.bodies.forEach((body: Body, index) => {
      const mesh = meshes[index]
      if (mesh === undefined) return
      mesh.position.set(body.position[0], body.position[1], body.position[2])
      mesh.quaternion.set(body.rotation[0], body.rotation[1], body.rotation[2], body.rotation[3])
    })
  }

  const emit = (point: [number, number, number], strength: number): void => {
    const amount = Math.round(6 + 10 * strength)
    for (let n = 0; n < amount; n++) {
      const i = nextSpark
      nextSpark = (nextSpark + 1) % SPARKS
      sparkPositions.set(point, i * 3)
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(Math.random() * 2 - 1)
      const speed = 0.6 + Math.random() * 1.4 * (0.5 + strength)
      sparkVelocity[i * 3] = Math.sin(phi) * Math.cos(theta) * speed
      sparkVelocity[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed
      sparkVelocity[i * 3 + 2] = Math.cos(phi) * speed
      sparkLife[i] = 0.7 + Math.random() * 0.6
    }
  }

  let frame = 0
  let last = 0
  let elapsed = 0
  let disposed = false

  const render = (dt: number): void => {
    for (const collision of stepWorld(world, dt)) emit(collision.point, collision.strength)
    syncMeshes()
    for (let i = 0; i < DUST; i++) {
      const y = i * 3 + 1
      dustPositions[y] = (dustPositions[y] as number) + (dustSpeed[i] as number) * dt
      if ((dustPositions[y] as number) > VOLUME.halfHeight * 1.4) dustPositions[y] = -VOLUME.halfHeight * 1.4
    }
    dustGeometry.getAttribute('position').needsUpdate = true
    elapsed += dt
    starSheets.forEach((sheet, index) => {
      const phase = elapsed * 0.5 + index * Math.PI
      sheet.material.opacity = look.starOpacity * (0.65 + 0.35 * Math.sin(phase))
      sheet.points.rotation.z = elapsed * 0.004 * (index === 0 ? 1 : -1)
    })
    let alive = 0
    for (let i = 0; i < SPARKS; i++) {
      if ((sparkLife[i] as number) <= 0) {
        sparkPositions[i * 3 + 2] = 1000 // parked far behind the camera
        continue
      }
      alive++
      sparkLife[i] = (sparkLife[i] as number) - dt
      for (let k = 0; k < 3; k++) {
        const p = i * 3 + k
        sparkPositions[p] = (sparkPositions[p] as number) + (sparkVelocity[p] as number) * dt
        sparkVelocity[p] = (sparkVelocity[p] as number) * (1 - 2.2 * dt)
      }
    }
    sparkMaterial.opacity = alive > 0 ? 0.9 : 0
    sparkGeometry.getAttribute('position').needsUpdate = true
    camera.position.x += (pointer.x * 0.9 - camera.position.x) * Math.min(1, dt * 1.2)
    camera.position.y += (-pointer.y * 0.6 - camera.position.y) * Math.min(1, dt * 1.2)
    camera.lookAt(0, 0, (VOLUME.zMin + VOLUME.zMax) / 2)
    renderer.render(scene, camera)
  }

  const tick = (time: number): void => {
    if (disposed) return
    frame = requestAnimationFrame(tick)
    // 60 fps normally, 24 fps while Stockfish works, so the engine keeps the CPU.
    const minGap = options.isEngineBusy() ? 1000 / 24 : 1000 / 60 - 1
    if (last !== 0 && time - last < minGap) return
    const dt = last === 0 ? 0 : (time - last) / 1000
    last = time
    render(dt)
  }

  const start = (): void => {
    if (options.reducedMotion || document.hidden || disposed) return
    cancelAnimationFrame(frame)
    last = 0
    frame = requestAnimationFrame(tick)
  }
  const onVisibility = (): void => {
    if (document.hidden) cancelAnimationFrame(frame)
    else start()
  }
  document.addEventListener('visibilitychange', onVisibility)

  // Shaders compile in the driver's own threads; drawing first would freeze the page until done.
  await renderer.compileAsync(scene, camera)
  render(0)
  start()

  return {
    setTheme: (theme) => {
      look = LOOKS[theme]
      const next = look.materials()
      meshes.forEach((mesh, index) => {
        const body = world.bodies[index]
        if (body !== undefined) mesh.material = next[body.material] as THREE.Material
      })
      for (const material of materials) material.dispose()
      materials = next
      applyLook()
      if (options.reducedMotion) render(0)
    },
    dispose: () => {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
      for (const geometry of geometries.values()) geometry.dispose()
      for (const material of materials) material.dispose()
      dustGeometry.dispose()
      for (const sheet of starSheets) {
        sheet.geometry.dispose()
        sheet.material.dispose()
      }
      sparkGeometry.dispose()
      dustMaterial.dispose()
      sparkMaterial.dispose()
      dot.dispose()
      star.dispose()
      environment.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
