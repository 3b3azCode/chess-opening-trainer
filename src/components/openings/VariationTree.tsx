import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { VariationRecord } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'

interface VariationTreeProps {
  repertoire: RepertoireService
  selectedId: string
  onSelect: (variationId: string) => void
}

/** Nested list of the variation hierarchy (parent → children). */
export function VariationTree({ repertoire, selectedId, onSelect }: VariationTreeProps) {
  const { m } = useI18n()
  return (
    <ul role="tree" aria-label={m.explorer.variationTree} className="space-y-0.5 py-1">
      {repertoire.getRootVariations().map((variation) => (
        <TreeItem key={variation.id} repertoire={repertoire} variation={variation} selectedId={selectedId} onSelect={onSelect} />
      ))}
    </ul>
  )
}

function TreeItem({
  repertoire,
  variation,
  selectedId,
  onSelect,
}: {
  repertoire: RepertoireService
  variation: VariationRecord
  selectedId: string
  onSelect: (variationId: string) => void
}) {
  const content = useContent(repertoire.opening.id)
  const children = repertoire.getChildren(variation.id)
  const selected = variation.id === selectedId
  return (
    <li role="treeitem" aria-selected={selected} aria-expanded={children.length > 0 ? true : undefined}>
      <button
        type="button"
        onClick={() => onSelect(variation.id)}
        className={`flex w-full items-baseline justify-between gap-2 rounded-md px-2 py-1 max-lg:py-2 text-start text-sm transition-colors ${
          selected ? 'bg-elevated font-semibold text-fg' : 'text-fg-muted hover:bg-elevated/60 hover:text-fg'
        }`}
      >
        <span>{content.variationName(variation)}</span>
        {variation.eco !== undefined && <span className="shrink-0 text-xs text-fg-subtle">{variation.eco}</span>}
      </button>
      {children.length > 0 && (
        <ul role="group" className="ms-3 border-s border-line ps-2">
          {children.map((child) => (
            <TreeItem key={child.id} repertoire={repertoire} variation={child} selectedId={selectedId} onSelect={onSelect} />
          ))}
        </ul>
      )}
    </li>
  )
}
