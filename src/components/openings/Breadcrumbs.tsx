import { ChevronRight } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'

export interface Crumb {
  readonly label: string
  /** Omit for the current page. */
  readonly to?: string
  /** Small decorative marker before the label, such as an opening's flag. */
  readonly icon?: ReactNode
}

export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  const { m } = useI18n()
  return (
    <nav aria-label={m.detail.breadcrumb}>
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1">
            {index > 0 && <SmoothIcon icon={ChevronRight} className="size-3.5 text-fg-subtle rtl:rotate-180" />}
            {item.to !== undefined ? (
              <Link to={item.to} className="inline-flex items-center gap-1.5 text-fg-muted transition-colors hover:text-secondary">
                {item.icon}
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="inline-flex items-center gap-1.5 font-semibold text-fg">
                {item.icon}
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
