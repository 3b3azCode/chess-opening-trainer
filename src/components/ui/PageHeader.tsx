interface PageHeaderProps {
  /** Section icon in public/icons/nav (the same one the sidebar shows). */
  icon: 'openings' | 'learn' | 'practice' | 'play' | 'analysis' | 'progress' | 'settings'
  title: string
  subtitle: string
}

/** The one header of every section page: section icon, title, one line of explanation. */
export function PageHeader({ icon, title, subtitle }: PageHeaderProps) {
  return (
    <header className="flex animate-fade-up items-center gap-4">
      <img src={`/icons/nav/${icon}.svg`} alt="" className="size-12 shrink-0" />
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 text-base text-fg-muted">{subtitle}</p>
      </div>
    </header>
  )
}
