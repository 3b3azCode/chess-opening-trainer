import { Eye, EyeOff } from 'lucide-react'
import { useEngineStore } from '@/stores/engine.store'
import { engineStore } from '@/stores/engine.store'
import { useI18n } from '@/i18n'

/**
 * "Show Best Moves": a presentation setting. It shows or hides engine arrows and candidate lines
 * only; Stockfish keeps running, evaluating and classifying either way.
 */
export function ShowBestMovesToggle() {
  const { m } = useI18n()
  const show = useEngineStore((s) => s.showBestMoves)
  const Icon = show ? Eye : EyeOff
  return (
    <button
      type="button"
      aria-pressed={show}
      onClick={() => engineStore.getState().setShowBestMoves(!show)}
      className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold max-lg:min-h-9 max-lg:px-3 transition-colors ${
        show ? 'bg-accent/12 text-accent' : 'bg-elevated text-fg-muted hover:bg-line hover:text-fg'
      }`}
    >
      <Icon className="size-4" aria-hidden="true" />
      {m.engine.showBestMoves}
    </button>
  )
}
