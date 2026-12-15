import { Compass, Ellipsis, Eye, EyeOff, Flag, Pause, Play, Settings2 } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useI18n } from '@/i18n'
import { engineStore, useEngineStore } from '@/stores/engine.store'

interface SessionMenuProps {
  paused: boolean
  /** null: the session is over. */
  onPauseToggle: (() => void) | null
  onEnd: (() => void) | null
  onExplore?: () => void
  onSetup: () => void
}

/**
 * Everything about the session that is not the next move, behind one button. A disclosure with
 * plain buttons: Escape, a click outside or a choice closes it.
 */
export function SessionMenu({ paused, onPauseToggle, onEnd, onExplore, onSetup }: SessionMenuProps) {
  const { m } = useI18n()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listId = useId()
  const showBest = useEngineStore((s) => s.showBestMoves)
  const c = m.training.controls

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent): void => {
      if (!(rootRef.current?.contains(event.target as Node) ?? false)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const run = (action: () => void) => (): void => {
    setOpen(false)
    buttonRef.current?.focus()
    action()
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={c.menu}
        title={c.menu}
        onClick={() => setOpen((value) => !value)}
        className="flex size-10 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-elevated hover:text-fg aria-expanded:bg-elevated aria-expanded:text-fg"
      >
        <SmoothIcon icon={Ellipsis} className="size-5" />
      </button>
      {open && (
        <ul id={listId} aria-label={c.group} className="dropdown-pop absolute end-0 top-full z-30 mt-1 w-max min-w-56 rounded-xl border border-line bg-panel p-1.5 shadow-xl">
          {onPauseToggle !== null && <Item icon={paused ? Play : Pause} label={paused ? c.resume : c.pause} onClick={run(onPauseToggle)} />}
          <Item
            icon={showBest ? Eye : EyeOff}
            label={m.engine.showBestMoves}
            pressed={showBest}
            onClick={() => engineStore.getState().setShowBestMoves(!showBest)}
          />
          {onExplore !== undefined && <Item icon={Compass} label={m.review.explore.button} onClick={run(onExplore)} />}
          <Item icon={Settings2} label={c.setup} onClick={run(onSetup)} />
          {onEnd !== null && <Item icon={Flag} label={c.end} onClick={run(onEnd)} />}
        </ul>
      )}
    </div>
  )
}

function Item({ icon: Icon, label, pressed, onClick }: { icon: LucideIcon; label: string; pressed?: boolean; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onClick}
        className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start text-sm font-medium text-fg-muted transition-colors hover:bg-elevated hover:text-fg aria-pressed:text-secondary"
      >
        <SmoothIcon icon={Icon} className="size-4 shrink-0" />
        {label}
      </button>
    </li>
  )
}
