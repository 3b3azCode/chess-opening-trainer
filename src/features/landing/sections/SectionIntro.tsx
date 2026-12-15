import type { ReactNode } from 'react'
import { Reveal } from '../Reveal'

/** Numbered kicker, display title and body for a feature section. */
export function SectionIntro({ index, kicker, title, body, id, children }: { index: number; kicker: string; title: string; body: string; id: string; children?: ReactNode }) {
  return (
    <Reveal className="flex flex-col items-start">
      <p className="flex items-center gap-3 text-sm font-semibold text-secondary">
        <span className="land-index font-notation text-xs" aria-hidden="true">
          {String(index).padStart(2, '0')}
        </span>
        <span className="h-px w-8 bg-secondary/50" aria-hidden="true" />
        {kicker}
      </p>
      <h3 id={id} className="land-heading mt-4 text-[clamp(2rem,4.2vw,3.4rem)]">
        {title}
      </h3>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">{body}</p>
      {children}
    </Reveal>
  )
}
