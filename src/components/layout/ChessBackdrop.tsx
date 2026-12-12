import { useEffect, useRef } from 'react'
import type { BackdropHandle } from '@/backdrop/backdrop.scene'
import { useBackdropStore } from '@/stores/backdrop.store'
import { engineStore } from '@/stores/engine.store'
import { themeStore, useThemeStore } from '@/stores/theme.store'
import { afterSplash } from '@/utils/splash'

function webglAvailable(): boolean {
  try {
    const probe = document.createElement('canvas')
    return probe.getContext('webgl2') !== null || probe.getContext('webgl') !== null
  } catch {
    return false
  }
}

/**
 * Decorative 3D background behind the page content: physically lit chess pieces (obsidian,
 * chrome, emerald glass, brass) drifting in zero gravity with gentle collisions, dust and
 * sparks. three.js is loaded on demand after the page is idle; nothing here blocks the UI or
 * the engine. Without WebGL, or with `pieces` off, only the soft light pools remain.
 */
export function ChessBackdrop({ pieces = true }: { pieces?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<BackdropHandle | null>(null)
  const theme = useThemeStore((s) => s.theme)
  const enabled = useBackdropStore((s) => s.enabled) && pieces

  useEffect(() => {
    const canvas = canvasRef.current
    if (!enabled || canvas === null || !webglAvailable()) return
    let cancelled = false
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const boot = (): void => {
      void import('@/backdrop/backdrop.scene')
        .then(({ createBackdropScene }) =>
          createBackdropScene(canvas, {
            theme: themeStore.getState().theme,
            reducedMotion,
            isEngineBusy: () => engineStore.getState().status === 'analyzing',
          }),
        )
        .then((handle) => {
          if (cancelled) handle.dispose()
          else {
            handleRef.current = handle
            canvas.dataset.ready = 'true'
          }
        })
        .catch(() => {
          // Decorative only: if the model or WebGL fails, the page simply keeps the light pools.
        })
    }
    // Wait for an idle moment so the first paint and engine start-up come first.
    const win: Window = window
    const hasIdle = typeof win.requestIdleCallback === 'function'
    let idle = 0
    // Creating the scene blocks the page for a moment: never while the first-visit rook is jumping.
    const cancelWait = afterSplash(() => {
      idle = hasIdle ? win.requestIdleCallback(boot, { timeout: 1500 }) : win.setTimeout(boot, 400)
    })
    return () => {
      cancelled = true
      cancelWait()
      if (hasIdle) win.cancelIdleCallback(idle)
      else win.clearTimeout(idle)
      handleRef.current?.dispose()
      handleRef.current = null
      delete canvas.dataset.ready
    }
  }, [enabled])

  useEffect(() => {
    handleRef.current?.setTheme(theme)
  }, [theme])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="chess-backdrop">
      {/* Atmospheric light pools behind the 3D scene, then a vignette that frames the content. */}
      <div className="backdrop-light backdrop-light-a" />
      <div className="backdrop-light backdrop-light-b" />
      {enabled && <canvas ref={canvasRef} className="backdrop-canvas absolute inset-0 size-full" />}
      <div className="backdrop-haze absolute inset-0" />
      <div className="backdrop-vignette absolute inset-0" />
    </div>
  )
}
