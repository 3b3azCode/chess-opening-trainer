import { ChevronDown, GraduationCap, Target } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { VariationRecord } from '@/openings/opening.types'
import { keyToFen } from '@/openings/position-key'
import type { RepertoireService } from '@/openings/repertoire.service'
import { ScopeProgress } from '@/components/progress/ScopeProgress'
import { BoardPreview } from './BoardPreview'
import { explorerPath, trainingPath } from './labels'
import { definingMoves, variationCardId } from './opening-view.utils'

/** Responsive grid of variation cards (same size everywhere). Sub-variations appear under their parent when it is opened. */
export function VariationGrid({ repertoire, variations }: { repertoire: RepertoireService; variations: readonly VariationRecord[] }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set())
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

  return (
    <li id={variationCardId(variation.id)} className="lift group/card flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-sm hover:border-secondary/40">
      <Link to={explore} aria-label={name} className="block p-2.5 pb-0">
        <div className="overflow-hidden rounded-md ring-1 ring-line">
          <BoardPreview id={`var-${variation.id}`} fen={keyToFen(variation.startKey)} label={m.detail.positionLabel(name)} orientation={opening.trainingSide} showNotation />
        </div>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug">
          <Link to={explore} tabIndex={-1} className="transition-colors hover:text-secondary">
            {name}
          </Link>
        </h3>
        {moves !== '' && (
          <p className="truncate text-xs font-medium text-fg-subtle" title={moves}>
            <bdi dir="ltr">{moves}</bdi>
          </p>
        )}
        <ScopeProgress repertoire={repertoire} scope={{ kind: 'variation', variationId: variation.id }} name={name} className="pt-1" />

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
  'inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg border border-line bg-elevated px-1.5 text-xs font-semibold text-fg-muted transition duration-200 hover:border-secondary/40 hover:text-fg'
