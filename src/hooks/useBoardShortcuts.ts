import { useEffect } from 'react'
import type { StoreApi } from 'zustand/vanilla'
import type { ChessStore } from '@/stores/chess.store'

/** True when the key event belongs to a text field and must not drive the board. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/**
 * Board keyboard shortcuts: Left / Right (previous / next move), Home / End
 * (first / last move), F (flip). Ignored while typing, with modifier keys,
 * and while the promotion dialog is open (it handles its own keys).
 *
 * One window listener per mounted hook, removed on cleanup, so StrictMode's
 * mount / unmount / mount cycle never leaves duplicates behind.
 */
export function useBoardShortcuts(store: StoreApi<ChessStore>, enabled = true): void {
  useEffect(() => {
    if (!enabled) return

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented) return
      // Holding F must not flip the board back and forth.
      if (event.repeat && (event.key === 'f' || event.key === 'F')) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (isTypingTarget(event.target)) return
      const state = store.getState()
      if (state.pendingPromotion !== null) return

      switch (event.key) {
        case 'ArrowLeft':
          state.goToPrevious()
          break
        case 'ArrowRight':
          state.goToNext()
          break
        case 'Home':
          state.goToStart()
          break
        case 'End':
          state.goToLive()
          break
        case 'f':
        case 'F':
          state.flipBoard()
          break
        default:
          return
      }
      event.preventDefault()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [store, enabled])
}
