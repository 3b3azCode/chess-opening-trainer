import type { LucideIcon } from 'lucide-react'
import { IconTile } from './IconTile'

interface PageHeaderProps {
  /** The section's icon, the same one the sidebar shows. */
  icon: LucideIcon
  title: string
  subtitle: string
}

/** The one header of every section page: section icon, title, one line of explanation. */
export function PageHeader({ icon, title, subtitle }: PageHeaderProps) {
  return (
    <header className="flex animate-fade-up items-center gap-4">
      <IconTile icon={icon} />
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 text-base text-fg-muted">{subtitle}</p>
      </div>
    </header>
  )
}
