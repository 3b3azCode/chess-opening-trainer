interface EvalBarPlaceholderProps {
  height: number
}

/**
 * Inactive evaluation bar, shown while engine analysis is off. It deliberately shows no
 * fill and no numbers: a 50/50 bar without an engine result would be a fake evaluation.
 */
export function EvalBarPlaceholder({ height }: EvalBarPlaceholderProps) {
  return (
    <div
      role="img"
      aria-label="Evaluation bar inactive: engine analysis is off"
      title="Evaluation unavailable: engine analysis is off"
      className="flex w-[22px] shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line bg-elevated/60"
      style={{ height }}
    >
      <span
        className="select-none whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-fg-subtle"
        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        aria-hidden="true"
      >
        Engine off
      </span>
    </div>
  )
}
