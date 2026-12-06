import { useI18n } from '@/i18n'

interface EvalBarPlaceholderProps {
  height: number
}

/**
 * Inactive evaluation bar, shown while engine analysis is off. It deliberately shows no
 * fill and no numbers: a 50/50 bar without an engine result would be a fake evaluation.
 */
export function EvalBarPlaceholder({ height }: EvalBarPlaceholderProps) {
  const { m } = useI18n()
  return (
    <div
      role="img"
      aria-label={m.evalBar.inactiveAria}
      title={m.evalBar.inactiveTitle}
      className="flex w-[22px] shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line bg-elevated/60"
      style={{ height }}
    >
      <span
        className="select-none whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-fg-subtle"
        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        aria-hidden="true"
      >
        {m.evalBar.engineOff}
      </span>
    </div>
  )
}
