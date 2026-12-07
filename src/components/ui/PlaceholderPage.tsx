import { Hammer } from 'lucide-react'
import { NAV_ITEMS } from '@/app/navigation'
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
  const image = NAV_ITEMS.find((item) => item.path === path)?.image
  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center gap-5 p-8 text-center">
      <span className="grid size-20 place-items-center rounded-2xl border border-line bg-panel text-accent">
        {image ? <img src={image} alt="" className="size-11" /> : <Hammer className="size-9" aria-hidden="true" />}
      </span>
      <div>
        <h1 className="text-3xl font-extrabold">{text?.label ?? title}</h1>
        <p className="mt-2 text-base text-fg-muted">{text?.description ?? description}</p>
      </div>
      <p className="rounded-full border border-line bg-panel px-4 py-1.5 text-xs font-semibold text-fg-subtle">
        {m.placeholder.notImplemented(phase)}
      </p>
    </div>
  )
}
