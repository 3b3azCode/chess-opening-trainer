import { useEffect, useRef } from 'react'
import { createScene, LAYERS, PIECE_TYPES, resizeScene, stepScene } from '@/backdrop/backdrop.physics'
import type { PieceType, Scene } from '@/backdrop/backdrop.physics'
import { useBackdropStore } from '@/stores/backdrop.store'
import { useThemeStore } from '@/stores/theme.store'
import type { AppTheme } from '@/stores/theme.store'

/** Chessnut pieces (Apache-2.0, see public/pieces/modern/LICENSE.txt): solid silhouettes tint well. */
const SPRITE_SRC = (type: PieceType): string => `/pieces/modern/b${type}.svg`
const SPRITE_PX = 160
const PAD = 36
/** Pre-rendered blur per depth layer, so no per-frame filters are needed. */
const LAYER_BLUR = [3.2, 1.2, 0] as const

interface Palette {
  bodyTop: string
  bodyMid: string
  bodyBottom: string
  glow: string
  glowBlur: number
  alpha: number
  dust: string
  spark: string
  /** Additive blending glows on dark; on light it would vanish, so plain blending is used. */
  particleBlend: GlobalCompositeOperation
}

const PALETTES: Record<AppTheme, Palette> = {
  dark: { bodyTop: '#46546a', bodyMid: '#1c222c', bodyBottom: '#0c0f14', glow: 'rgba(76, 208, 138, 0.55)', glowBlur: 22, alpha: 0.85, dust: '170, 230, 200', spark: '120, 240, 175', particleBlend: 'lighter' },
  light: { bodyTop: '#9eaabb', bodyMid: '#c3ccd8', bodyBottom: '#dfe4eb', glow: 'rgba(26, 154, 95, 0.3)', glowBlur: 18, alpha: 0.7, dust: '26, 120, 80', spark: '26, 154, 95', particleBlend: 'source-over' },
}

type SpriteSet = HTMLCanvasElement[][]

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Could not load ${src}`))
    image.src = src
  })
}

/** Dark glassy body with a soft emerald rim light, one canvas per (layer, piece). */
function buildSprites(images: Map<PieceType, HTMLImageElement>, palette: Palette): SpriteSet {
  return LAYERS.map((_, layer) =>
    PIECE_TYPES.map((type) => {
      const size = SPRITE_PX + PAD * 2
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      const image = images.get(type)
      if (ctx === null || image === undefined) return canvas

      // Body: the silhouette filled with a vertical gradient.
      const body = document.createElement('canvas')
      body.width = SPRITE_PX
      body.height = SPRITE_PX
      const bctx = body.getContext('2d')
      if (bctx === null) return canvas
      bctx.drawImage(image, 0, 0, SPRITE_PX, SPRITE_PX)
      bctx.globalCompositeOperation = 'source-in'
      const gradient = bctx.createLinearGradient(0, 0, 0, SPRITE_PX)
      gradient.addColorStop(0, palette.bodyTop)
      gradient.addColorStop(0.38, palette.bodyMid)
      gradient.addColorStop(1, palette.bodyBottom)
      bctx.fillStyle = gradient
      bctx.fillRect(0, 0, SPRITE_PX, SPRITE_PX)

      const blur = LAYER_BLUR[layer] ?? 0
      if (blur > 0) ctx.filter = `blur(${blur}px)`
      // Rim light first (shadow of the body), then the body on top of it.
      ctx.shadowColor = palette.glow
      ctx.shadowBlur = palette.glowBlur
      ctx.drawImage(body, PAD, PAD)
      ctx.shadowBlur = 0
      ctx.drawImage(body, PAD, PAD)
      return canvas
    }),
  )
}

/**
 * Decorative animated background behind the page content: chess pieces drifting in zero
 * gravity, knocking into each other, dust motes and sparks, under slow coloured lights.
 * Canvas 2D, about 60 draw calls a frame; paused when hidden, static under reduced motion.
 */
export function ChessBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const theme = useThemeStore((s) => s.theme)
  const enabled = useBackdropStore((s) => s.enabled)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!enabled || canvas === null) return
    const ctx = canvas.getContext('2d')
    if (ctx === null) return
    const palette = PALETTES[theme]
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let scene: Scene | null = null
    let sprites: SpriteSet | null = null
    let frame = 0
    let last = 0
    let disposed = false
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)

    const fit = (): void => {
      const { clientWidth: w, clientHeight: h } = canvas
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      if (scene === null) scene = createScene(w, h)
      else resizeScene(scene, w, h)
    }

    const draw = (): void => {
      if (scene === null || sprites === null) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, scene.width, scene.height)
      // Back to front: far layer first.
      for (let layer = 0; layer < LAYERS.length; layer++) {
        const layerAlpha = (LAYERS[layer]?.alpha ?? 1) * palette.alpha
        for (const piece of scene.pieces) {
          if (piece.layer !== layer) continue
          const sprite = sprites[layer]?.[PIECE_TYPES.indexOf(piece.type)]
          if (sprite === undefined) continue
          const scale = piece.size / SPRITE_PX
          ctx.save()
          ctx.globalAlpha = layerAlpha
          ctx.translate(piece.x, piece.y)
          ctx.rotate(piece.angle)
          ctx.scale(scale, scale)
          ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2)
          ctx.restore()
        }
      }
      ctx.globalCompositeOperation = palette.particleBlend
      for (const p of scene.particles) {
        const fade = Math.min(1, p.life / p.maxLife, (p.maxLife - p.life) / 0.8 + 0.2)
        const alpha = p.kind === 'spark' ? fade * 0.9 : fade * (0.25 + 0.2 * Math.sin(p.twinkle))
        if (alpha <= 0.01) continue
        ctx.fillStyle = `rgba(${p.kind === 'spark' ? palette.spark : palette.dust}, ${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    const tick = (time: number): void => {
      if (disposed) return
      if (scene !== null) stepScene(scene, last === 0 ? 0 : (time - last) / 1000)
      last = time
      draw()
      frame = requestAnimationFrame(tick)
    }

    const start = (): void => {
      if (reduced || document.hidden || disposed) return
      cancelAnimationFrame(frame)
      last = 0
      frame = requestAnimationFrame(tick)
    }
    const onVisibility = (): void => {
      if (document.hidden) cancelAnimationFrame(frame)
      else start()
    }

    fit()
    const observer = new ResizeObserver(() => {
      fit()
      if (reduced) draw()
    })
    observer.observe(canvas)
    document.addEventListener('visibilitychange', onVisibility)

    void Promise.all(PIECE_TYPES.map(async (type) => [type, await loadImage(SPRITE_SRC(type))] as const))
      .then((entries) => {
        if (disposed) return
        sprites = buildSprites(new Map(entries), palette)
        draw()
        start()
      })
      .catch(() => {
        // Decorative only: without the images the page simply has no floating pieces.
      })

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled, theme])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="chess-backdrop">
      {/* Atmospheric lights: slow drifting colour pools, then a vignette that frames the content. */}
      <div className="backdrop-light backdrop-light-a" />
      <div className="backdrop-light backdrop-light-b" />
      {enabled && <canvas ref={canvasRef} className="absolute inset-0 size-full" />}
      <div className="backdrop-vignette absolute inset-0" />
    </div>
  )
}
