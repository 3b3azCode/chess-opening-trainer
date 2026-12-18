import { Check, ChevronDown, GraduationCap, Target, Trophy } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { VariationRecord } from '@/openings/opening.types'
import { keyToFen } from '@/openings/position-key'
import type { RepertoireService } from '@/openings/repertoire.service'
import { useResumePoint } from '@/stores/resume.store'
import { ProgressBar, ResumeLink, StageIcons } from './OpeningProgress'
import { useStageProgress } from './opening-progress'
import { BoardPreview } from './BoardPreview'
import { explorerPath, trainingPath } from './labels'
import { definingMoves, variationCardId } from './opening-view.utils'

/** Responsive grid of variation cards (same size everywhere). Sub-variations appear under their parent when it is opened. */
export function VariationGrid({ repertoire, variations }: { repertoire: RepertoireService; variations: readonly VariationRecord[] }) {
  const point = useResumePoint(repertoire.opening.id)
  // The last studied variation is visible at once: its parents start opened.
  const [open, setOpen] = useState<ReadonlySet<string>>(() =>
    point === null ? new Set() : new Set(repertoire.getAncestry(point.variationId).slice(0, -1).map((item) => item.id)),
  )
  const toggle = (id: string): void =>
    setOpen((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:gap-4 sm:[grid-template-columns:repeat(auto-fill,minmax(12.5rem,1fr))]">
      {variations.map((variation) => {
        const children = repertoire.getChildren(variation.id)
        const isOpen = open.has(variation.id)
        return [
          <VariationCard
            key={variation.id}
            repertoire={repertoire}
            variation={variation}
            subCount={children.length}
            open={isOpen}
            onToggle={() => toggle(variation.id)}
          />,
          isOpen && children.length > 0 ? (
            <li key={`${variation.id}-children`} id={`${variationCardId(variation.id)}-children`} className="animate-fade-up col-span-full rounded-xl bg-elevated/50 p-3 sm:p-4">
              <VariationGrid repertoire={repertoire} variations={children} />
            </li>
          ) : null,
        ]
      })}
    </ul>
  )
}

interface VariationCardProps {
  repertoire: RepertoireService
  variation: VariationRecord
  subCount: number
  open: boolean
  onToggle: () => void
}

/**
 * Variation card: board preview (coordinates, LTR in every language), name, starting moves,
 * Learn / Practice, and a toggle for sub-variations when there are any. Board and name open the explorer.
 */
export function VariationCard({ repertoire, variation, subCount, open, onToggle }: VariationCardProps) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const { opening } = repertoire
  const name = content.variationName(variation)
  const moves = definingMoves(repertoire, variation.id)
  const explore = explorerPath(opening.id, variation.id)
  const scope = `variation:${variation.id}`
  // Real progress: lines of this variation and its sub-variations, each once.
  const progress = useStageProgress(repertoire, { kind: 'variation', variationId: variation.id })
  const point = useResumePoint(opening.id)
  const active = point !== null && point.variationId === variation.id
  const p = m.openingProgress
  const frame = progress.mastered
    ? 'border-secondary/60 shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-secondary)_25%,transparent),0_8px_24px_-12px_color-mix(in_srgb,var(--color-secondary)_55%,transparent)]'
    : progress.state === 'done'
      ? 'border-success/45'
      : 'border-line hover:border-fg-subtle/40'

  return (
    <li
      id={variationCardId(variation.id)}
      className={`lift group/card flex min-w-0 flex-col overflow-hidden rounded-xl border bg-panel shadow-sm transition-[border-color,box-shadow] duration-500 ${frame} ${active ? 'ring-2 ring-sky-400/45 ring-offset-0' : ''}`}
      data-testid="variation-card"
      data-progress={progress.mastered ? 'mastered' : progress.state}
      data-active={active || undefined}
    >
      <Link to={explore} aria-label={name} className="relative block p-2.5 pb-0">
        {(progress.mastered || progress.state === 'done') && (
          <span
            className={`badge-pop absolute end-4 top-4 z-10 grid size-6 place-items-center rounded-full shadow-md ring-2 ring-panel ${
              progress.mastered ? 'bg-secondary text-black' : 'bg-success text-black'
            }`}
            title={progress.mastered ? p.mastered : p.done}
            data-testid="variation-badge"
          >
            <SmoothIcon icon={progress.mastered ? Trophy : Check} className="size-3.5" />
            <span className="sr-only">{progress.mastered ? p.mastered : p.done}</span>
          </span>
        )}
        <div className="overflow-hidden rounded-md ring-1 ring-line">
          <BoardPreview id={`var-${variation.id}`} fen={keyToFen(variation.startKey)} label={m.detail.positionLabel(name)} orientation={opening.trainingSide} showNotation />
        </div>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug">
          <Link to={explore} tabIndex={-1} className="transition-colors hover:text-fg">
            {name}
          </Link>
        </h3>
        {moves !== '' && (
          <p className="truncate text-xs font-medium text-fg-subtle" title={moves}>
            <bdi dir="ltr">{moves}</bdi>
          </p>
        )}
        {progress.state !== 'untouched' && (
          <div className="flex min-w-0 flex-col gap-1.5 pt-1.5" data-testid="variation-progress">
            <div className="flex items-center justify-between gap-2">
              <StageIcons value={progress} />
              {progress.due > 0 && (
                <span className="shrink-0 rounded-full bg-warning/15 px-1.5 py-px text-[10px] font-bold text-warning" data-testid="scope-progress-due">
                  {m.progress.due(progress.due)}
                </span>
              )}
            </div>
            <ProgressBar value={progress} label={p.percentDone(name, Math.round(progress.ratio * 100))} tone={progress.mastered ? 'gold' : progress.state === 'done' ? 'success' : 'neutral'} />
          </div>
        )}
        {active && point !== null && (
          <div className="flex items-center justify-between gap-2 pt-1.5" data-testid="variation-resume">
            <span className="truncate text-[11px] font-semibold text-sky-300">{p.lastActive}</span>
            <ResumeLink repertoire={repertoire} point={point} className="h-7 shrink-0" />
          </div>
        )}

        {/* Bottom block: same position in every card, so the buttons line up across a row. */}
        <div className="mt-auto flex flex-col gap-1.5 pt-2">
          {subCount > 0 && (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              aria-controls={open ? `${variationCardId(variation.id)}-children` : undefined}
              aria-label={open ? m.detail.collapseBranch(name) : m.detail.expandBranch(name)}
              className={`inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                open ? 'bg-secondary/15 text-secondary' : 'text-fg-muted hover:bg-elevated hover:text-fg'
              }`}
            >
              {m.detail.openSub(subCount)}
              <SmoothIcon icon={ChevronDown} className={`size-3.5 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <Link to={trainingPath('learn', opening.id, scope)} aria-label={m.training.library.learnVariation(name)} className={ACTION}>
              <SmoothIcon icon={GraduationCap} className="size-3.5 shrink-0 text-sky-500" />
              <span className="truncate">{m.training.library.learn}</span>
            </Link>
            <Link to={trainingPath('practice', opening.id, scope)} aria-label={m.training.library.practiceVariation(name)} className={ACTION}>
              <SmoothIcon icon={Target} className="size-3.5 shrink-0 text-rose-500" />
              <span className="truncate">{m.training.library.practice}</span>
            </Link>
          </div>
        </div>
      </div>
    </li>
  )
}

const ACTION =
  'inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg border border-line bg-elevated px-1.5 text-xs font-semibold text-fg-muted transition duration-200 hover:border-fg-subtle/40 hover:text-fg'
