import { useI18n } from '@/i18n'
import type { MasterySummary } from '@/progress'
import { levelCounts } from './chart.utils'
import { LEVEL_FILL, LEVEL_ORDER } from './progress.colors'

/**
 * Stacked bar of a scope's positions by level (strongest first). Segments are separated by a 2px
 * surface gap, never a stroke. The bar itself is decorative: the same counts are in its label and
 * in the legend / text next to it.
 */
export function MasteryBar({ summary, label, size = 'md' }: { summary: MasterySummary; label: string; size?: 'sm' | 'md' }) {
  const { m } = useI18n()
  const counts = levelCounts(summary)
  const total = Math.max(1, summary.total)
  const title = LEVEL_ORDER.filter((level) => counts[level] > 0)
    .map((level) => `${m.progress.levels[level]} ${counts[level]}`)
    .join(' · ')
  return (
    <div
      role="img"
      aria-label={`${label}. ${title}`}
      title={title}
      className={`flex w-full gap-[2px] overflow-hidden rounded-full ${size === 'sm' ? 'h-1.5' : 'h-2.5'}`}
    >
      {LEVEL_ORDER.map((level) =>
        counts[level] === 0 ? null : (
          <span key={level} data-level={level} className="h-full" style={{ width: `${(counts[level] / total) * 100}%`, background: LEVEL_FILL[level] }} />
        ),
      )}
    </div>
  )
}

export function MasteryLegend({ summary }: { summary: MasterySummary }) {
  const { m } = useI18n()
  const counts = levelCounts(summary)
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
      {LEVEL_ORDER.map((level) => (
        <li key={level} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: LEVEL_FILL[level] }} aria-hidden="true" />
          {m.progress.levels[level]}
          <span className="font-semibold tabular-nums text-fg">{counts[level]}</span>
        </li>
      ))}
    </ul>
  )
}
