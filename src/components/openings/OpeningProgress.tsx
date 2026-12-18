/**
 * Per-user progress on the opening page (src/progress/variation-progress.ts): three compact stage
 * icons, an animated bar with the percentage, and the Resume link. Everything comes from the saved
 * progress, which the sync store keeps in step with the account, so it updates as soon as a line is
 * learned, trained or practised, here or on another device.
 */
import { BookOpen, GraduationCap, Play, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n } from '@/i18n'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { ProgressStage, StageProgress } from '@/progress/variation-progress'
import { resumeHref } from './opening-progress'
import type { ResumePoint } from '@/stores/resume.store'
import { STAGES, STAGE_TINT } from '@/training/stages'

const STAGE_ICON: Record<ProgressStage, LucideIcon> = { learn: BookOpen, train: GraduationCap, practice: Target }

/** Learn / Train / Practice: filled in the stage colour when every line is done, faint when some are. */
export function StageIcons({ value, size = 'sm' }: { value: StageProgress; size?: 'sm' | 'md' }) {
  const { m } = useI18n()
  return (
    <ul className="flex items-center gap-1" aria-label={m.stages.label} data-testid="stage-icons">
      {STAGES.map((stage) => {
        const count = value[stage]
        const full = count.total > 0 && count.done === count.total
        const some = count.done > 0 && !full
        return (
          <li
            key={stage}
            data-stage={stage}
            data-state={full ? 'done' : some ? 'partial' : 'none'}
            title={m.openingProgress.stage(m.stages.names[stage], count.done, count.total)}
            style={{ '--stage': STAGE_TINT[stage] } as CSSProperties}
            className={`grid shrink-0 place-items-center rounded-md transition-colors duration-300 ${size === 'md' ? 'size-7' : 'size-5'} ${
              full
                ? 'bg-[color-mix(in_srgb,var(--stage)_22%,transparent)] text-[var(--stage)]'
                : some
                  ? 'text-[color-mix(in_srgb,var(--stage)_70%,var(--color-fg-subtle))] ring-1 ring-inset ring-[color-mix(in_srgb,var(--stage)_35%,transparent)]'
                  : 'text-fg-subtle/60'
            }`}
          >
            <SmoothIcon icon={STAGE_ICON[stage]} className={size === 'md' ? 'size-3.5' : 'size-3'} />
            <span className="sr-only">{m.openingProgress.stage(m.stages.names[stage], count.done, count.total)}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** The bar grows to the value (transform only), so a change after a session is seen, not jumped. */
export function ProgressBar({ value, label, tone = 'neutral' }: { value: StageProgress; label: string; tone?: 'neutral' | 'success' | 'gold' }) {
  const percent = Math.round(value.ratio * 100)
  const fill = tone === 'gold' ? 'bg-secondary' : tone === 'success' ? 'bg-success' : 'bg-fg-muted'
  return (
    <div className="flex min-w-0 items-center gap-2" data-testid="stage-progress">
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-fg/[0.08]">
        <div
          className={`progress-grow h-full origin-left rounded-full transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] rtl:origin-right ${fill}`}
          style={{ transform: `scaleX(${value.ratio})` }}
        />
      </div>
      <span className="shrink-0 text-xs font-bold tabular-nums text-fg-muted" data-testid="stage-progress-value">
        {percent}%
      </span>
    </div>
  )
}

export function ResumeLink({ repertoire, point, className = '' }: { repertoire: RepertoireService; point: ResumePoint; className?: string }) {
  const { m } = useI18n()
  return (
    <Link
      to={resumeHref(repertoire, point)}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500/15 px-3 text-xs font-bold text-sky-300 ring-1 ring-inset ring-sky-400/30 transition-colors hover:bg-sky-500/25 ${className}`}
      data-testid="resume"
    >
      <SmoothIcon icon={Play} filled className="size-3 rtl:-scale-x-100" />
      {m.openingProgress.resume}
    </Link>
  )
}
