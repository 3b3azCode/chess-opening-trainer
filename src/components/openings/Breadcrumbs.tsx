import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n'

export interface Crumb {
  readonly label: string
  /** Omit for the current page. */
  readonly to?: string
}

export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  const { m } = useI18n()
  return (
    <nav aria-label={m.detail.breadcrumb}>
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1">
            {index > 0 && <ChevronRight className="size-3.5 text-fg-subtle rtl:rotate-180" aria-hidden="true" />}
            {item.to !== undefined ? (
              <Link to={item.to} className="text-fg-muted transition-colors hover:text-accent">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-semibold text-fg">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
