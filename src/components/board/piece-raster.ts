/**
 * Smooth pictures (pieces, move badges, interface icons) at their exact size.
 *
 * Chrome draws an SVG <img> on the graphics card with four levels of edge smoothing, so on a
 * normal (1x) screen they look jagged. Here each one is drawn once per pixel size on a software
 * canvas, which smooths edges fully. Pieces also get a little light from above and a soft shadow.
 * Where a canvas is not available the caller simply keeps the SVG.
 */
const ready = new Map<string, string>()
/** Decoded images, kept so that a piece mounted later shows its picture in the same frame. */
const held = new Map<string, HTMLImageElement>()
const pending = new Map<string, Promise<string | null>>()
/** Sizes change while a window is resized: the oldest pictures are dropped. */
const MAX_PICTURES = 320

/** piece: light and shadow are added; plain: exactly the artwork. */
export type Finish = 'piece' | 'plain'

const keyOf = (url: string, size: number): string => `${size} ${url}`

async function load(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

async function draw(url: string, size: number, finish: Finish): Promise<string | null> {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  // willReadFrequently keeps the canvas off the graphics card.
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (context === null) return null
  context.drawImage(await load(url), 0, 0, size, size)
  if (finish === 'plain') return canvas.toDataURL('image/png')

  // Volume: lighter at the top, a touch darker at the base, only where the piece is.
  const light = context.createLinearGradient(0, 0, 0, size)
  light.addColorStop(0.1, 'rgb(255 255 255 / 0.22)')
  light.addColorStop(0.55, 'rgb(255 255 255 / 0.08)')
  light.addColorStop(0.95, 'rgb(0 0 0 / 0.1)')
  context.globalCompositeOperation = 'source-atop'
  context.fillStyle = light
  context.fillRect(0, 0, size, size)

  const shadow = document.createElement('canvas')
  shadow.width = size
  shadow.height = size
  const out = shadow.getContext('2d', { willReadFrequently: true })
  if (out === null) return null
  out.shadowColor = 'rgb(0 0 0 / 0.35)'
  out.shadowBlur = size * 0.035
  out.shadowOffsetY = size * 0.018
  out.drawImage(canvas, 0, 0)
  return shadow.toDataURL('image/png')
}

/** The finished picture, if this piece was already drawn at this size. */
export function rasterizedPiece(url: string, size: number): string | null {
  return ready.get(keyOf(url, size)) ?? null
}

/** Draws the picture at `size` device pixels. null: not possible here, keep the SVG. */
export function rasterizePiece(url: string, size: number, finish: Finish = 'piece'): Promise<string | null> {
  const key = keyOf(url, size)
  const done = ready.get(key)
  if (done !== undefined) return Promise.resolve(done)
  let job = pending.get(key)
  if (job === undefined) {
    job = draw(url, size, finish)
      .then(async (picture) => {
        if (picture === null) return null
        held.set(key, await load(picture))
        ready.set(key, picture)
        const oldest = ready.keys().next().value
        if (ready.size > MAX_PICTURES && oldest !== undefined) {
          ready.delete(oldest)
          held.delete(oldest)
        }
        return picture
      })
      .catch(() => null)
      .finally(() => pending.delete(key))
    pending.set(key, job)
  }
  return job
}
