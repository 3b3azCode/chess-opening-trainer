import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { VariationRecord } from '@/openings/opening.types'
import { keyToFen } from '@/openings/position-key'
import type { RepertoireService } from '@/openings/repertoire.service'
import { BoardPreview } from './BoardPreview'
import { branchMove } from './opening-view.utils'
import { TONE_COLOR } from './tones'

interface VariationMapProps {
  repertoire: RepertoireService
  /** Called with a variation id when its node is picked (the page scrolls to its card). */
  onPick: (variationId: string) => void
}

/** Text in the tone's hue that stays readable on both themes. */
const TONE_TEXT = 'color-mix(in srgb, var(--tone) 72%, var(--color-fg))'

/**
 * Visual tree of the repertoire: the opening's start position on top, every top-level variation as
 * a branch column, sub-variations folded under their parent. Branch lines and node rings take the
 * category color. Built from the repertoire graph (parentId / childIds), nothing is hard-coded.
 * Mini boards are LTR (BoardPreview); the move labels are isolated LTR text.
 */
export function VariationMap({ repertoire, onPick }: VariationMapProps) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const { opening } = repertoire
  const roots = repertoire.getRootVariations()
  const toneOf = (variation: VariationRecord): string => {
    const category = opening.categories.find((item) => item.id === variation.category)
    return TONE_COLOR[category?.tone ?? 'green']
  }

  return (
    <section aria-labelledby="variation-map-heading" className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id="variation-map-heading" className="text-lg font-bold">
            <span aria-hidden="true">🌳</span> {m.detail.variationMap}
          </h2>
          <p className="mt-0.5 text-xs text-fg-subtle">{m.detail.mapHint}</p>
        </div>
        {/* Legend: what each branch color means. */}
        <ul className="flex flex-wrap gap-1.5">
          {opening.categories.map((category) => (
            <li
              key={category.id}
              style={{ '--tone': TONE_COLOR[category.tone] } as CSSProperties}
              className="flex items-center gap-1.5 rounded-full bg-elevated/70 px-2 py-0.5 text-[11px] font-medium text-fg-muted"
            >
              <span className="size-2 rounded-full bg-[var(--tone)]" aria-hidden="true" />
              {content.categoryName(category)}
            </li>
          ))}
        </ul>
      </div>

      {/* Trunk: the position every branch starts from. */}
      <div className="mt-4 flex justify-center">
        <div className="flex items-center gap-3 rounded-xl border border-line bg-elevated/50 p-2 pe-4">
          <div className="w-14 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-line">
            <BoardPreview id={`map-root-${opening.id}`} fen={keyToFen(repertoire.graph.rootKey)} label={m.detail.startPosition(content.openingName(opening.name))} orientation={opening.trainingSide} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold">{m.detail.startNode}</p>
            <p className="text-xs font-semibold text-fg-subtle">
              <bdi dir="ltr">{opening.rootMoves}</bdi>
            </p>
          </div>
        </div>
      </div>
      <div className="mx-auto h-4 w-0.5 bg-line" aria-hidden="true" />

      <ul role="tree" aria-label={m.explorer.variationTree} className="grid gap-3 border-t-2 border-line pt-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,14.5rem),1fr))]">
        {roots.map((variation) => (
          <li key={variation.id} role="none" style={{ '--tone': toneOf(variation) } as CSSProperties} className="relative before:absolute before:-top-4 before:start-6 before:h-4 before:w-0.5 before:bg-[var(--tone)]">
            <MapNode repertoire={repertoire} variation={variation} toneOf={toneOf} onPick={onPick} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function MapNode({
  repertoire,
  variation,
  toneOf,
  onPick,
}: {
  repertoire: RepertoireService
  variation: VariationRecord
  toneOf: (variation: VariationRecord) => string
  onPick: (variationId: string) => void
}) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const children = repertoire.getChildren(variation.id)
  const [open, setOpen] = useState(true)
  const name = content.variationName(variation)
  const move = branchMove(variation.startMoves)

  return (
    <div role="treeitem" aria-expanded={children.length > 0 ? open : undefined} aria-label={name}>
      <div className="group/node flex items-stretch rounded-xl border border-line bg-[color-mix(in_srgb,var(--tone)_7%,var(--color-panel))] transition hover:border-[color-mix(in_srgb,var(--tone)_55%,var(--color-line))] hover:shadow-md">
        <button
          type="button"
          onClick={() => onPick(variation.id)}
          aria-label={m.detail.jumpTo(name)}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 text-start"
        >
          <span className="w-14 shrink-0 overflow-hidden rounded-[3px] ring-2 ring-[color-mix(in_srgb,var(--tone)_60%,transparent)] transition-transform duration-200 group-hover/node:scale-[1.04]">
            <BoardPreview id={`map-${variation.id}`} fen={keyToFen(variation.startKey)} label={m.detail.positionLabel(name)} orientation={repertoire.opening.trainingSide} />
          </span>
          <span className="min-w-0">
            <span className="line-clamp-2 text-[13px] font-semibold leading-snug">{name}</span>
            {move !== '' && (
              <span className="mt-0.5 block text-xs font-bold" style={{ color: TONE_TEXT }}>
                <bdi dir="ltr">{move}</bdi>
              </span>
            )}
          </span>
        </button>
        {children.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={open ? m.detail.collapseBranch(name) : m.detail.expandBranch(name)}
            className="grid w-8 shrink-0 place-items-center rounded-e-xl border-s border-line text-fg-subtle transition-colors hover:bg-elevated hover:text-fg"
          >
            <span className="flex flex-col items-center text-[10px] font-bold leading-none">
              <ChevronDown className={`size-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
              {children.length}
            </span>
          </button>
        )}
      </div>
      {children.length > 0 && (
        <div inert={!open} className={`collapse-body ${open ? 'is-open' : ''}`}>
          <div className="min-h-0 overflow-hidden">
            <ul role="group" className="ms-6 space-y-2 border-s-2 border-[var(--tone)] ps-3 pt-2">
              {children.map((child) => (
                <li
                  key={child.id}
                  role="none"
                  style={{ '--tone': toneOf(child) } as CSSProperties}
                  className="relative before:absolute before:-start-3.5 before:top-[1.85rem] before:h-0.5 before:w-3 before:bg-[var(--tone)]"
                >
                  <MapNode repertoire={repertoire} variation={child} toneOf={toneOf} onPick={onPick} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
