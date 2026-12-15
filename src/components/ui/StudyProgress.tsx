import type { ReactNode } from 'react'

/** Compact progress: "Move 7 of 12" and a thin bar (a native progressbar for assistive tech). */
export function StudyProgress({ current, total, label, text }: { current: number; total: number; label: string; text: ReactNode }) {
  const ratio = total === 0 ? 0 : Math.min(1, current / total)
  return (
    <div className="mt-2 flex items-center gap-2.5" data-testid="study-progress">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-valuetext={typeof text === 'string' ? text : undefined}
        className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-elevated"
      >
        <div className="h-full rounded-full bg-secondary transition-[width] duration-300" style={{ width: `${ratio * 100}%` }} />
      </div>
      <span className="shrink-0 text-xs font-semibold tabular-nums text-fg-muted">{text}</span>
    </div>
  )
}
