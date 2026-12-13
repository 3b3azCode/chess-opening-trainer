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
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { useI18n } from '@/i18n'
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
      <SmoothIcon icon={Icon} className="size-[18px]" />
    </button>
  )
}

interface WorkspaceControlsProps {
  store: StoreApi<ChessStore>
  /**
   * false: the move navigation row is hidden below lg, because the page shows the same buttons
   * directly below the board there (BoardNavBar). Default true.
   */
  navBelowLg?: boolean
}

/** Navigation and game commands. Every button maps to a real store action. */
export function WorkspaceControls({ store, navBelowLg = true }: WorkspaceControlsProps) {
  const { m } = useI18n()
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
      {/* Move navigation keeps chess order (left = back) in every language. */}
      <div role="group" aria-label={m.controls.moveNavigation} dir="ltr" className={`flex gap-1.5 ${navBelowLg ? '' : 'max-lg:hidden'}`}>
        <ControlButton label={m.controls.first} shortcut="Home" icon={ChevronFirst} onClick={actions.goToStart} disabled={s.cursor === 0} />
        <ControlButton label={m.controls.previous} shortcut="ArrowLeft" icon={ChevronLeft} onClick={actions.goToPrevious} disabled={s.cursor === 0} />
        <ControlButton label={m.controls.next} shortcut="ArrowRight" icon={ChevronRight} onClick={actions.goToNext} disabled={s.isLive} />
        <ControlButton label={m.controls.last} shortcut="End" icon={ChevronLast} onClick={actions.goToLive} disabled={s.isLive} />
      </div>
      <div role="group" aria-label={m.controls.gameCommands} className="flex gap-1.5">
        <ControlButton label={m.controls.undo} icon={Undo2} onClick={actions.undo} disabled={!s.canUndo} />
        <ControlButton label={m.controls.redo} icon={Redo2} onClick={actions.redo} disabled={!s.canRedo} />
        <ControlButton label={m.controls.restart} icon={RotateCcw} onClick={actions.restart} disabled={!hasHistory} />
        <ControlButton
          label={m.controls.newGame}
          icon={FilePlus2}
          onClick={actions.newGame}
          disabled={s.isStandardStart && !hasHistory}
        />
        <ControlButton label={m.controls.flip} shortcut="F" icon={RefreshCcw} onClick={actions.flipBoard} />
        <ControlButton
          label={m.controls.clearAnnotations}
          icon={Eraser}
          onClick={() => actions.clearAnnotations('user')}
          disabled={!s.hasUserAnnotations}
        />
      </div>
    </div>
  )
}
