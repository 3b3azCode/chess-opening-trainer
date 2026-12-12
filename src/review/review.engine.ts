/** The review store's view of the always-on engine (injectable for tests). */
import { ENGINE_PRIORITY } from '@/engine'
import type { EngineClient } from '@/engine'
import { ENGINE_BUILD_IDS } from '@/engine/engine.types'
import { engineStore } from '@/stores/engine.store'
import type { ReviewEngineInfo } from './review.types'

export interface ReviewEngineAdapter {
  /** Makes sure the shared engine exists and is loading. */
  ensure(): void
  /** Resolves with the engine identity once it can search; rejects on failure or abort. */
  whenReady(signal: AbortSignal): Promise<ReviewEngineInfo>
  /** Whether a build id is the engine this app ships, known without loading it. */
  isCurrentBuild(buildId: string): boolean
  /** A low-priority client of the shared scheduler (the caller disposes it). */
  client(): EngineClient
}

const READY_TIMEOUT_MS = 180_000

export function createStoreEngineAdapter(): ReviewEngineAdapter {
  const info = (): ReviewEngineInfo => {
    const state = engineStore.getState()
    return {
      name: state.engineName ?? 'Stockfish',
      buildLabel: state.build?.label ?? 'Stockfish',
      buildId: state.build?.id ?? 'unknown',
      threads: state.applied?.threads ?? null,
      hashMb: state.applied?.hashMb ?? null,
    }
  }
  return {
    isCurrentBuild: (buildId) => (ENGINE_BUILD_IDS as readonly string[]).includes(buildId),
    ensure: () => engineStore.getState().ensure(),
    client: () => engineStore.getState().client('review', ENGINE_PRIORITY.review),
    whenReady: (signal) =>
      new Promise<ReviewEngineInfo>((resolve, reject) => {
        const usable = (): boolean => ['ready', 'analyzing'].includes(engineStore.getState().status)
        if (usable()) return resolve(info())
        const finish = (action: () => void): void => {
          clearTimeout(timer)
          unsubscribe()
          signal.removeEventListener('abort', onAbort)
          action()
        }
        const onAbort = (): void => finish(() => reject(new DOMException('aborted', 'AbortError')))
        const timer = setTimeout(() => finish(() => reject(new Error('Stockfish did not start in time.'))), READY_TIMEOUT_MS)
        const unsubscribe = engineStore.subscribe((state) => {
          if (usable()) finish(() => resolve(info()))
          // Automatic recovery is bounded: once it is used up the error is final until Retry.
          else if (state.status === 'error' && state.recoveryAttempts >= 2) {
            finish(() => reject(new Error(state.error?.message ?? 'Stockfish could not start.')))
          }
        })
        signal.addEventListener('abort', onAbort)
      }),
  }
}
