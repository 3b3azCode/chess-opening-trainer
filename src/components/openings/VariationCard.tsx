import { Dumbbell, GraduationCap, Swords, Target } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { CategoryTone, VariationRecord } from '@/openings/opening.types'
import { keyToFen } from '@/openings/position-key'
import type { RepertoireService } from '@/openings/repertoire.service'
import { BoardPreview } from './BoardPreview'
import { DifficultyDots } from './DifficultyDots'
import { explorerPath, trainingPath } from './labels'
import { definingMoves, variationCardId } from './opening-view.utils'
import { TONE_COLOR } from './tones'

const TRACK_COLOR = { aggressive: '#f43f5e', positional: 'var(--color-accent)' } as const

interface VariationCardProps {
  repertoire: RepertoireService
  variation: VariationRecord
  tone: CategoryTone
  /** Briefly rings the card (reached from the variation map). */
  flash?: boolean
}

/**
 * Vertical variation card: a large board preview of the variation's start position (with
 * coordinates, LTR in every language) on top; title, defining moves, difficulty and line counts
 * below; Learn / Practice / Drill at the bottom. The board and the title open the explorer.
 */
export function VariationCard({ repertoire, variation, tone, flash = false }: VariationCardProps) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const { opening } = repertoire
  const name = content.variationName(variation)
  const lines = repertoire.getLines(variation.id)
  const traps = lines.filter((line) => line.kind === 'trap').length
  const parent = variation.parentId === null ? null : repertoire.getVariation(variation.parentId)
  const explore = explorerPath(opening.id, variation.id)
  const scope = `variation:${variation.id}`
  const track = TRACK_COLOR[variation.track === 'aggressive' ? 'aggressive' : 'positional']

  return (
    <li
      id={variationCardId(variation.id)}
      style={{ '--tone': TONE_COLOR[tone] } as CSSProperties}
      className={`lift group/card flex min-w-0 scroll-mt-6 flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-sm hover:border-[color-mix(in_srgb,var(--tone)_45%,var(--color-line))] ${flash ? 'card-flash' : ''}`}
    >
      <div className="h-1 bg-[var(--tone)]" aria-hidden="true" />
      <Link to={explore} aria-label={name} className="block bg-[color-mix(in_srgb,var(--tone)_8%,var(--color-app))] p-3">
        <div className="overflow-hidden rounded-md shadow-lg ring-1 ring-line transition-transform duration-300 group-hover/card:scale-[1.015]">
          <BoardPreview id={`var-${variation.id}`} fen={keyToFen(variation.startKey)} label={m.detail.positionLabel(name)} orientation={opening.trainingSide} showNotation />
        </div>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3.5">
        <div className="min-w-0">
          {parent !== null && <p className="truncate text-[11px] font-medium text-fg-subtle">{content.variationName(parent)} ›</p>}
          <div className="flex items-start justify-between gap-2">
            <h4 className="min-w-0 text-[15px] font-extrabold leading-snug">
              <Link to={explore} tabIndex={-1} className="transition-colors hover:text-[color-mix(in_srgb,var(--tone)_75%,var(--color-fg))]">
                {name}
              </Link>
            </h4>
            {variation.eco !== undefined && <span className="mt-0.5 shrink-0 rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-fg-muted">{variation.eco}</span>}
          </div>
          <p className="mt-1 truncate text-xs font-semibold text-fg-muted" title={definingMoves(repertoire, variation.id)}>
            <bdi dir="ltr">{definingMoves(repertoire, variation.id)}</bdi>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span
            style={{ '--chip': track } as CSSProperties}
            className="rounded-full bg-[color-mix(in_srgb,var(--chip)_15%,transparent)] px-2 py-0.5 font-semibold text-[color-mix(in_srgb,var(--chip)_80%,var(--color-fg))]"
          >
            {m.labels.track[variation.track]}
          </span>
          <DifficultyDots difficulty={variation.difficulty} />
          <span className="text-fg-subtle">{lines.length > 0 ? m.detail.linesCount(lines.length) : m.detail.subVariations(variation.childIds.length)}</span>
          {traps > 0 && (
            <span className="inline-flex items-center gap-0.5 text-fg-subtle" title={m.detail.traps}>
              <Swords className="size-3 text-rose-500" aria-hidden="true" />
              {traps}
            </span>
          )}
        </div>

        <div className="mt-auto grid grid-cols-3 gap-1.5 pt-1">
          <Link to={trainingPath('learn', opening.id, scope)} aria-label={m.training.library.learnVariation(name)} className={ACTION}>
            <GraduationCap className="size-3.5 shrink-0 text-sky-500" aria-hidden="true" />
            <span className="truncate">{m.training.library.learn}</span>
          </Link>
          <Link to={trainingPath('practice', opening.id, scope)} aria-label={m.training.library.practiceVariation(name)} className={ACTION}>
            <Target className="size-3.5 shrink-0 text-rose-500" aria-hidden="true" />
            <span className="truncate">{m.training.library.practice}</span>
          </Link>
          <Link to={trainingPath('practice', opening.id, scope, { mode: 'drill' })} aria-label={`${m.training.modes.drill}: ${name}`} className={ACTION}>
            <Dumbbell className="size-3.5 shrink-0 text-amber-500" aria-hidden="true" />
            <span className="truncate">{m.training.library.drill}</span>
          </Link>
        </div>
      </div>
    </li>
  )
}

const ACTION =
  'inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg border border-line bg-elevated px-1.5 text-xs font-semibold text-fg-muted transition duration-200 hover:-translate-y-px hover:border-[color-mix(in_srgb,var(--tone)_45%,var(--color-line))] hover:text-fg active:translate-y-0'
