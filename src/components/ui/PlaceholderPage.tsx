import { useI18n } from '@/i18n'

interface PlaceholderPageProps {
  /** Route path: picks the translated title and description. */
  path: string
  title: string
  description: string
  phase: number
}

/** Marks sections that are not implemented yet. Removed as phases land. */
export function PlaceholderPage({ path, title, description, phase }: PlaceholderPageProps) {
  const { m } = useI18n()
  const text = m.nav[path]
  return (
    <div className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold">{text?.label ?? title}</h1>
      <p className="mt-2 text-sm text-fg-muted">{text?.description ?? description}</p>
      <p className="mt-6 inline-block border border-line bg-panel px-3 py-1.5 text-xs text-fg-subtle">
        {m.placeholder.notImplemented(phase)}
      </p>
    </div>
  )
}
