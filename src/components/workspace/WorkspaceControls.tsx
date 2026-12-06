import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FilePlus2,
  Redo2,
  RefreshCcw,
  RotateCcw,
  Undo2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import type { ChessStore } from '@/stores/chess.store'

interface ControlButtonProps {
  label: string
  shortcut?: string
  icon: LucideIcon
  onClick: () => void
  disabled?: boolean
}

export function ControlButton({ label, shortcut, icon: Icon, onClick, disabled = false }: ControlButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={shortcut !== undefined ? `${label} (${shortcut})` : label}
      className="flex h-9 flex-1 items-center justify-center rounded-sm bg-elevated text-fg-muted transition-[color,background-color,transform] hover:bg-line hover:text-fg active:scale-95 disabled:cursor-not-allowed disabled:active:scale-100 disabled:opacity-35 disabled:hover:bg-elevated disabled:hover:text-fg-muted"
    >
      <Icon className="size-[18px]" aria-hidden="true" />
    </button>
  )
}

interface WorkspaceControlsProps {
  store: StoreApi<ChessStore>
}

/** Navigation and game commands. Every button maps to a real store action. */
export function WorkspaceControls({ store }: WorkspaceControlsProps) {
  const s = useStore(
    store,
    useShallow((state) => ({
      cursor: state.snapshot.cursor,
      isLive: state.snapshot.isLive,
      moveCount: state.snapshot.moves.length,
      canUndo: state.snapshot.canUndo,
      canRedo: state.snapshot.canRedo,
      isStandardStart: state.snapshot.isStandardStart,
      hasUserAnnotations: state.annotations.some((annotation) => annotation.owner === 'user'),
    })),
  )
  const actions = store.getState()
  const hasHistory = s.moveCount > 0 || s.canRedo

  return (
    <div className="space-y-1.5 border-t border-line px-3 py-2.5">
      <div role="group" aria-label="Move navigation" className="flex gap-1.5">
        <ControlButton label="First move" shortcut="Home" icon={ChevronFirst} onClick={actions.goToStart} disabled={s.cursor === 0} />
        <ControlButton label="Previous move" shortcut="ArrowLeft" icon={ChevronLeft} onClick={actions.goToPrevious} disabled={s.cursor === 0} />
        <ControlButton label="Next move" shortcut="ArrowRight" icon={ChevronRight} onClick={actions.goToNext} disabled={s.isLive} />
        <ControlButton label="Last move" shortcut="End" icon={ChevronLast} onClick={actions.goToLive} disabled={s.isLive} />
      </div>
      <div role="group" aria-label="Game commands" className="flex gap-1.5">
        <ControlButton label="Undo move" icon={Undo2} onClick={actions.undo} disabled={!s.canUndo} />
        <ControlButton label="Redo move" icon={Redo2} onClick={actions.redo} disabled={!s.canRedo} />
        <ControlButton label="Restart from initial position" icon={RotateCcw} onClick={actions.restart} disabled={!hasHistory} />
        <ControlButton
          label="New game"
          icon={FilePlus2}
          onClick={actions.newGame}
          disabled={s.isStandardStart && !hasHistory}
        />
        <ControlButton label="Flip board" shortcut="F" icon={RefreshCcw} onClick={actions.flipBoard} />
        <ControlButton
          label="Clear arrows and marks"
          icon={Eraser}
          onClick={() => actions.clearAnnotations('user')}
          disabled={!s.hasUserAnnotations}
        />
      </div>
    </div>
  )
}
