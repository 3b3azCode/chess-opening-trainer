/**
 * Learn → Train → Practice for the line or variation on screen (src/training/stages.ts). The current
 * stage is filled in its colour; the others are links to the same line in that stage; a finished
 * stage shows a check. Completion comes from the caller (real progress only), never guessed.
 */
import { BookOpen, Check, ChevronRight, GraduationCap, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n } from '@/i18n'
import type { LearningStage } from '@/training/stages'
import { STAGES, STAGE_TINT } from '@/training/stages'

const STAGE_ICON: Record<LearningStage, LucideIcon> = { learn: BookOpen, train: GraduationCap, practice: Target }

export interface StageStepperProps {
  readonly current: LearningStage
  /** Where each stage opens for the same line or variation (the current one is not a link). */
  readonly links: Partial<Record<LearningStage, string>>
  /** Stages actually completed for this line; omitted stages show no check. */
  readonly done?: Partial<Record<LearningStage, boolean>>
  readonly className?: string
}

export function StageStepper({ current, links, done = {}, className = '' }: StageStepperProps) {
  const { m } = useI18n()
  const t = m.stages
  return (
    <nav aria-label={t.label} className={className} data-testid="stage-stepper" data-current={current}>
      <ol className="flex items-center gap-1">
        {STAGES.map((stage, index) => {
          const active = stage === current
          const finished = done[stage] === true
          const Icon = finished ? Check : STAGE_ICON[stage]
          const body = (
            <>
              <span
                aria-hidden="true"
                className={`grid size-5 shrink-0 place-items-center rounded-full transition-colors duration-200 ${
                  active || finished ? 'bg-[color-mix(in_srgb,var(--stage)_22%,transparent)] text-[var(--stage)]' : 'text-fg-subtle'
                }`}
              >
                <SmoothIcon icon={Icon} className="size-3" />
              </span>
              <span className="truncate">{t.names[stage]}</span>
            </>
          )
          const look = `flex min-h-8 min-w-0 items-center gap-1.5 rounded-lg ps-1 pe-2.5 text-xs font-semibold transition-colors duration-200 max-lg:min-h-10 ${
            active
              ? 'bg-[color-mix(in_srgb,var(--stage)_14%,transparent)] text-[color-mix(in_srgb,var(--stage)_70%,var(--color-fg))] ring-1 ring-inset ring-[color-mix(in_srgb,var(--stage)_35%,transparent)]'
              : 'text-fg-muted hover:bg-fg/[0.06] hover:text-fg'
          }`
          const href = links[stage]
          const title = `${t.hints[stage]}${finished ? ` · ${t.done}` : ''}`
          return (
            <li key={stage} className="flex min-w-0 items-center gap-1" style={{ '--stage': STAGE_TINT[stage] } as CSSProperties}>
              {index > 0 && <SmoothIcon icon={ChevronRight} className="size-3.5 shrink-0 text-fg-subtle rtl:-scale-x-100" />}
              {active || href === undefined ? (
                <span className={look} aria-current={active ? 'step' : undefined} title={active ? `${t.current} · ${title}` : title} data-stage={stage} data-done={finished || undefined}>
                  {body}
                </span>
              ) : (
                <Link to={href} className={look} title={title} data-stage={stage} data-done={finished || undefined}>
                  {body}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
