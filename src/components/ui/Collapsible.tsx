import { ChevronDown, type LucideIcon } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useId, useState } from 'react'
import type { ReactNode } from 'react'

interface CollapsibleProps {
  /** Heading text of the toggle. */
  title: ReactNode
  /** Small leading line icon. */
  icon?: LucideIcon
  /** Short text shown next to the title while closed (e.g. a count). */
  hint?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
  className?: string
  /** Heading level of the title. Default 2. */
  level?: 2 | 3
}

/**
 * Disclosure section with a smooth height animation (grid rows 0fr → 1fr, so no measuring).
 * The closed body is `inert`: not focusable and hidden from assistive technology.
 */
export function Collapsible({ title, icon: Icon, hint, defaultOpen = false, children, className = '', level = 2 }: CollapsibleProps) {
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = useId()
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <section className={`rounded-xl border border-line bg-panel ${className}`}>
      <Heading className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
          className="flex w-full items-center gap-2.5 rounded-xl px-4 py-3 text-start font-bold transition-colors hover:bg-elevated/50"
        >
          {Icon !== undefined && <SmoothIcon icon={Icon} className="size-4 shrink-0 text-fg-muted" />}
          <span className="min-w-0 flex-1 truncate">{title}</span>
          {hint !== undefined && !open && <span className="shrink-0 text-xs font-medium text-fg-subtle">{hint}</span>}
          <SmoothIcon icon={ChevronDown} className={`size-4 shrink-0 text-fg-subtle transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        </button>
      </Heading>
      <div id={bodyId} inert={!open} className={`collapse-body ${open ? 'is-open' : ''}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="px-4 pb-4">{children}</div>
        </div>
      </div>
    </section>
  )
}
