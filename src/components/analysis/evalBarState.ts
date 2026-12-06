import type { EngineStoreState } from '@/stores/engine.store'
import type { EvalBarState } from './EvalBar'

/** Maps engine store state to the bar state, or null when analysis is off (inactive bar). */
export function evalBarStateOf(
  state: Pick<EngineStoreState, 'enabled' | 'status' | 'analysis' | 'terminal'>,
): EvalBarState | null {
  if (!state.enabled) return null
  if (state.terminal !== null) return { kind: 'terminal', terminal: state.terminal }
  if (state.status === 'error' || state.status === 'disposed') return { kind: 'error' }
  const best = state.analysis?.lines[0]
  if (best !== undefined) return { kind: 'score', score: best.score, depth: state.analysis?.depth ?? best.depth }
  if (state.status === 'loading' || state.status === 'idle') return { kind: 'loading' }
  return { kind: 'pending' }
}
