interface PlaceholderPageProps {
  title: string
  description: string
  phase: number
}

/** Phase 1 only: marks sections that are not implemented yet. Removed as phases land. */
export function PlaceholderPage({ title, description, phase }: PlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-fg-muted">{description}</p>
      <p className="mt-6 inline-block border border-line bg-panel px-3 py-1.5 text-xs text-fg-subtle">
        Not implemented yet. Scheduled for Phase {phase}.
      </p>
    </div>
  )
}