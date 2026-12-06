interface EvalBarPlaceholderProps {
  height: number
}

/**
 * Inactive evaluation bar. It deliberately shows no fill and no numbers:
 * there is no engine until Phase 3, and a 50/50 bar would be a fake evaluation.
 */
export function EvalBarPlaceholder({ height }: EvalBarPlaceholderProps) {
  return (
    <div
      role="img"
      aria-label="Evaluation bar inactive: engine not connected yet"
      title="Evaluation unavailable: the engine is added in Phase 3"
      className="flex w-4 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line bg-elevated/60"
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
