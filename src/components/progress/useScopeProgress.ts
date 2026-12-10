import { useMemo } from 'react'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { MasterySummary } from '@/progress'
import { lineKey, scopeMastery } from '@/progress'
import { useProgressStore } from '@/stores/progress.store'
import { parseScope, scopeToParam, teachableLines } from '@/training/training.config'
import type { ScopeSelection } from '@/training/training.types'

export interface ScopeProgressView {
  readonly summary: MasterySummary
  /** Teachable lines of the scope, and how many of them were studied to their end in Learn. */
  readonly lines: number
  readonly linesLearned: number
}

/**
 * Mastery of a scope from the saved progress. Keyed by the scope's URL form, so callers may pass
 * a fresh scope object on every render; recomputed when the cards or learned lines change.
 */
export function useScopeProgress(repertoire: RepertoireService, scope: ScopeSelection): ScopeProgressView {
  const cards = useProgressStore((state) => state.progress.cards)
  const learned = useProgressStore((state) => state.progress.learned)
  const scopeKey = scopeToParam(scope)
  return useMemo(() => {
    const selection = parseScope(scopeKey) ?? { kind: 'all' }
    const summary = scopeMastery(repertoire, selection, cards, Date.now())
    const lines = teachableLines(repertoire, selection, repertoire.opening.trainingSide)
    const linesLearned = lines.filter((line) => learned[lineKey(repertoire.opening.id, line.id)] !== undefined).length
    return { summary, lines: lines.length, linesLearned }
  }, [repertoire, scopeKey, cards, learned])
}
