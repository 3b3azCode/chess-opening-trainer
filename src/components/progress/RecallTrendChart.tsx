import { useState } from 'react'
import { useI18n } from '@/i18n'
import { ChartCard, ChartTable } from './ChartCard'
import { percent } from './chart.utils'

interface TrendPoint {
  readonly id: string
  readonly endedAt: number
  readonly recall: number
}

const HEIGHT = 100

/**
 * First-try recall per session (0 to 100 %): one 2px line with 8px end-dots ringed in the surface
 * color. The line scales with the panel (non-scaling stroke); dots are HTML so they stay round,
 * and each one is a focusable hover target. The latest value is labelled at the end.
 */
export function RecallTrendChart({ points }: { points: readonly TrendPoint[] }) {
  const { m, locale } = useI18n()
  const p = m.progress
  const [active, setActive] = useState<number | null>(null)
  const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  const x = (index: number): number => (points.length === 1 ? 50 : (index / (points.length - 1)) * 100)
  const y = (recall: number): number => (1 - recall) * HEIGHT
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index)},${y(point.recall)}`).join(' ')
  const last = points.at(-1)
  const current = active === null ? null : points[active]

  return (
    <ChartCard
      title={p.trendTitle}
      subtitle={points.length === 0 ? p.trendEmpty : p.trendSubtitle(points.length)}
      table={<ChartTable head={[p.colDate, p.colRecall]} rows={points.map((point) => [date.format(point.endedAt), `${percent(point.recall)}%`])} />}
    >
      {points.length === 0 ? (
        <p className="grid h-40 place-items-center rounded-lg bg-app/40 text-sm text-fg-subtle">{p.trendEmpty}</p>
      ) : (
        <div className="flex h-40 gap-2" dir="ltr" data-testid="recall-chart">
          <div className="flex w-8 flex-col justify-between text-end text-[10px] tabular-nums text-fg-subtle" aria-hidden="true">
            {[100, 50, 0].map((tick) => (
              <span key={tick} className="-my-1.5 leading-3">{tick}%</span>
            ))}
          </div>
          <div className="relative me-10 flex-1" onMouseLeave={() => setActive(null)}>
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
              {[0, 1, 2].map((tick) => (
                <div key={tick} className="h-px bg-line" />
              ))}
            </div>
            <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
              <path d={path} fill="none" stroke="var(--color-secondary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {points.map((point, index) => (
              <button
                key={point.id}
                type="button"
                aria-label={`${date.format(point.endedAt)}: ${percent(point.recall)}%`}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                className="absolute grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-default place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-fg/60"
                style={{ left: `${x(index)}%`, top: `${y(point.recall)}%` }}
              >
                <span className={`block rounded-full border-2 border-panel ${active === index ? 'size-3.5 bg-secondary' : 'size-3 bg-fg-muted'}`} />
              </button>
            ))}
            {last !== undefined && (
              <span
                className="pointer-events-none absolute -translate-y-1/2 ps-3 text-xs font-bold tabular-nums text-fg"
                style={{ left: '100%', top: `${y(last.recall)}%` }}
              >
                {percent(last.recall)}%
              </span>
            )}
            {current != null && active !== null && (
              <div
                role="status"
                className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-line bg-elevated px-2 py-1 text-xs shadow-lg"
                style={{ left: `${x(active)}%`, top: `calc(${y(current.recall)}% - 2.5rem)` }}
              >
                <span className="font-bold text-fg">{percent(current.recall)}%</span>
                <span className="ms-1.5 text-fg-muted">{date.format(current.endedAt)}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </ChartCard>
  )
}
