import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, FlipVertical2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { useI18n } from '@/i18n'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { ChessStore } from '@/stores/chess.store'

const BUTTON =
  'flex h-11 min-w-0 flex-1 items-center justify-center rounded-lg bg-elevated text-fg transition-[background-color,transform] active:scale-95 active:bg-line disabled:cursor-not-allowed disabled:opacity-35 disabled:active:scale-100 [touch-action:manipulation]'

export function NavBarButton({ label, onClick, disabled = false, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={BUTTON}>
      {children}
    </button>
  )
}

interface BoardNavBarProps {
  store: StoreApi<ChessStore>
  /** Extra buttons placed between "next/last" and "flip" (e.g. critical-move jumps in Game Review). */
  extra?: ReactNode
}

/**
 * Compact, touch-friendly move navigation shown directly below the board on narrow screens
 * (ChessWorkspace `mobileControls`). Large 44px targets; chess order (left = back) in every
 * language, like the board itself. Every button maps to the same store action as the panel
 * controls it replaces on mobile.
 */
export function BoardNavBar({ store, extra }: BoardNavBarProps) {
  const { m } = useI18n()
  const s = useStore(store, useShallow((state) => ({ cursor: state.snapshot.cursor, isLive: state.snapshot.isLive })))
  const actions = store.getState()
  return (
    <div role="group" aria-label={m.controls.moveNavigation} dir="ltr" className="flex gap-1" data-testid="board-nav-bar">
      <NavBarButton label={m.controls.first} onClick={actions.goToStart} disabled={s.cursor === 0}>
        <SmoothIcon icon={ChevronFirst} className="size-5" />
      </NavBarButton>
      <NavBarButton label={m.controls.previous} onClick={actions.goToPrevious} disabled={s.cursor === 0}>
        <SmoothIcon icon={ChevronLeft} className="size-6" />
      </NavBarButton>
      <NavBarButton label={m.controls.next} onClick={actions.goToNext} disabled={s.isLive}>
        <SmoothIcon icon={ChevronRight} className="size-6" />
      </NavBarButton>
      <NavBarButton label={m.controls.last} onClick={actions.goToLive} disabled={s.isLive}>
        <SmoothIcon icon={ChevronLast} className="size-5" />
      </NavBarButton>
      {extra}
      <NavBarButton label={m.controls.flip} onClick={actions.flipBoard}>
        <SmoothIcon icon={FlipVertical2} className="size-[18px]" />
      </NavBarButton>
    </div>
  )
}
