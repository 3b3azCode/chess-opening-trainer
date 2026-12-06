import type { Difficulty } from '@/openings/opening.types'
import { useI18n } from '@/i18n'
import { DIFFICULTY_LEVEL } from './labels'

const DOT_COLORS = ['bg-emerald-400', 'bg-amber-400', 'bg-rose-400'] as const

/** Three dots, filled up to the level, with the level name for screen readers and tooltips. */
export function DifficultyDots({ difficulty }: { difficulty: Difficulty }) {
  const level = DIFFICULTY_LEVEL[difficulty]
  const { m } = useI18n()
  const label = m.labels.difficulty[difficulty]
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5" title={label}>
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          aria-hidden="true"
          className={`size-1.5 rounded-full ${index < level ? DOT_COLORS[level - 1] : 'bg-line'}`}
        />
      ))}
    </span>
  )
}
