/**
 * Completion cards (learning flow redesign):
 * - LineCompleteCard: compact, success green (a status colour, not a button), a check that draws
 *   itself, the stage just finished, the line's three stage states and a preview of what is next.
 * - VariationCompleteCard: the rarer achievement, in the app's soft gold, with a trophy and real
 *   counts per stage. Shown only when every line of the variation is done for that stage.
 * Both take their actions as children, so each place keeps its own buttons and links.
 * Motion is short (under 0.5 s), transform/opacity/stroke only, and still under reduced motion.
 */
import { Trophy } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n } from '@/i18n'
import type { LearningStage } from '@/training/stages'
import { STAGES, STAGE_TINT } from '@/training/stages'

function DrawnCheck() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path className="check-draw" d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function StageRow({ done }: { done: Record<LearningStage, boolean> }) {
  const { m } = useI18n()
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" aria-label={m.stages.label}>
      {STAGES.map((stage) => (
        <li key={stage} className="flex items-center gap-1.5" style={{ '--stage': STAGE_TINT[stage] } as CSSProperties} data-stage={stage} data-done={done[stage] || undefined}>
          <span aria-hidden="true" className={`size-2 rounded-full ${done[stage] ? 'bg-[var(--stage)]' : 'ring-1 ring-inset ring-fg-subtle/50'}`} />
          <span className={done[stage] ? 'font-semibold text-fg' : 'text-fg-subtle'}>{m.stages.names[stage]}</span>
          <span className="sr-only">: {done[stage] ? m.stages.done : m.stages.notYet}</span>
        </li>
      ))}
    </ul>
  )
}

export function LineCompleteCard({
  stage,
  lineName,
  done,
  next = null,
  children,
}: {
  stage: LearningStage
  lineName: string
  done: Record<LearningStage, boolean>
  /** The line suggested next, as a preview. */
  next?: string | null
  children?: ReactNode
}) {
  const { m } = useI18n()
  return (
    <section
      className="completion-card rounded-xl border border-success/30 bg-success/[0.07] p-3 text-sm"
      aria-label={m.completion.line[stage]}
      data-testid="line-complete"
      data-stage={stage}
    >
      <p className="flex items-center gap-2 font-bold text-success">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success/20">
          <DrawnCheck />
        </span>
        {m.completion.line[stage]}
      </p>
      <p className="mt-1 truncate text-fg-muted" title={lineName}>{lineName}</p>
      <div className="mt-2">
        <StageRow done={done} />
      </div>
      {next !== null && <p className="mt-2 truncate text-xs text-fg-subtle" title={next} data-testid="line-complete-next">{m.completion.next(next)}</p>}
      {children !== undefined && <div className="mt-3">{children}</div>}
    </section>
  )
}

export function VariationCompleteCard({
  stage,
  variationName,
  counts,
  children,
}: {
  stage: LearningStage
  variationName: string
  counts: { readonly learn: number; readonly train: number; readonly practice: number; readonly total: number }
  children?: ReactNode
}) {
  const { m } = useI18n()
  return (
    <section
      className="completion-card completion-card-gold relative overflow-hidden rounded-xl border border-secondary/40 bg-secondary/[0.08] p-3.5 text-sm"
      aria-label={m.completion.variation}
      data-testid="variation-complete"
      data-stage={stage}
    >
      <div className="flex items-center gap-3">
        <span className="trophy-rise grid size-10 shrink-0 place-items-center rounded-xl bg-secondary/20 text-secondary">
          <SmoothIcon icon={Trophy} className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-secondary">{m.completion.variation}</p>
          <p className="truncate font-bold text-fg" title={variationName}>{variationName}</p>
          <p className="text-xs text-fg-muted">{m.completion.variationStage[stage]}</p>
        </div>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2 text-center" aria-label={m.stages.label}>
        {STAGES.map((item) => {
          const value = counts[item]
          return (
            <li key={item} className="rounded-lg bg-fg/[0.05] px-2 py-1.5" style={{ '--stage': STAGE_TINT[item] } as CSSProperties} data-stage={item}>
              <p className="text-[11px] font-semibold text-fg-subtle">{m.stages.names[item]}</p>
              <p className={`text-sm font-bold tabular-nums ${value === counts.total ? 'text-[var(--stage)]' : 'text-fg'}`}>{m.completion.counts(value, counts.total)}</p>
              <span className="mt-1 block h-1 overflow-hidden rounded-full bg-fg/[0.08]" aria-hidden="true">
                <span className="block h-full origin-left rounded-full bg-[var(--stage)] rtl:origin-right" style={{ transform: `scaleX(${counts.total === 0 ? 0 : value / counts.total})` }} />
              </span>
            </li>
          )
        })}
      </ul>
      {children !== undefined && <div className="mt-3">{children}</div>}
    </section>
  )
}
