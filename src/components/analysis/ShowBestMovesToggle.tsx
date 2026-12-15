import { Eye, EyeOff } from 'lucide-react'
import { useEngineStore } from '@/stores/engine.store'
import { engineStore } from '@/stores/engine.store'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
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
      className={`flex items-center gap-1.5 min-h-9 rounded-sm px-3 text-xs font-semibold max-lg:min-h-11 transition-colors ${
        show ? 'bg-secondary/12 text-secondary' : 'bg-elevated text-fg-muted hover:bg-line hover:text-fg'
      }`}
    >
      <SmoothIcon icon={Icon} className="size-4" />
      {m.engine.showBestMoves}
    </button>
  )
}
