import type { ReactNode } from 'react'
import { useI18n } from '@/i18n'
import type { OpeningFlagCode } from '@/openings/opening.types'

/**
 * Inline SVG flags (3:2), drawn here so nothing is loaded from a CDN (COEP blocks it) and so
 * they render on Windows, which shows flag emoji as two letters.
 */
const FLAGS: Record<OpeningFlagCode, ReactNode> = {
  // Italy: vertical green, white, red tricolour.
  it: (
    <>
      <rect width="1" height="2" x="0" fill="#009246" />
      <rect width="1" height="2" x="1" fill="#ffffff" />
      <rect width="1" height="2" x="2" fill="#ce2b37" />
    </>
  ),
}

interface OpeningFlagProps {
  readonly code: OpeningFlagCode
  readonly className?: string
}

/**
 * Decorative flag next to an opening name. The name already says the same thing, so screen
 * readers skip it; sighted users get the country name as a tooltip.
 */
export function OpeningFlag({ code, className = 'h-4' }: OpeningFlagProps) {
  const { m } = useI18n()
  return (
    <span title={m.flags[code]} data-testid={`flag-${code}`} className="inline-flex shrink-0 align-middle">
      <svg
        viewBox="0 0 3 2"
        aria-hidden="true"
        focusable="false"
        className={`${className} aspect-[3/2] w-auto overflow-hidden rounded-[3px] shadow-sm ring-1 ring-black/25`}
      >
        {FLAGS[code]}
      </svg>
    </span>
  )
}
