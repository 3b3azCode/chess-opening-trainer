import { useState } from 'react'
import { useI18n } from '@/i18n'
import type { DayActivity } from '@/progress'
import { ChartCard, ChartTable } from './ChartCard'
import { dayToDate, niceMax } from './chart.utils'

/**
 * Positions answered per day: one series, so no legend. Columns grow from one baseline with a
 * rounded data end; each column is its own hover / focus target with a tooltip, and the same
 * numbers are available as a table.
 */
export function ActivityChart({ days }: { days: readonly DayActivity[] }) {
  const { m, locale } = useI18n()
  const p = m.progress
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(0, ...days.map((day) => day.positions)))
  const short = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' })
  const label = (day: DayActivity): string => `${short.format(dayToDate(day.day))}: ${p.activityTooltip(day.positions, day.sessions)}`
  const ticks = [max, max / 2, 0]
  const current = active === null ? null : days[active]

  return (
    <ChartCard
      title={p.activityTitle}
      subtitle={p.activitySubtitle(days.length)}
      table={
        <ChartTable
          head={[p.colDate, p.colPositions, p.colSessions]}
          rows={days.filter((day) => day.sessions > 0).map((day) => [short.format(dayToDate(day.day)), String(day.positions), String(day.sessions)])}
        />
      }
    >
      <div className="relative" dir="ltr" data-testid="activity-chart">
        <div className="flex h-40 gap-2">
          {/* Y axis: clean ticks; gridlines are hairlines one step off the surface. */}
          <div className="flex w-6 flex-col justify-between text-end text-[10px] tabular-nums text-fg-subtle" aria-hidden="true">
            {ticks.map((tick) => (
              <span key={tick} className="-my-1.5 leading-3">{tick}</span>
            ))}
          </div>
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden="true">
              {ticks.map((tick) => (
                <div key={tick} className="h-px bg-line" />
              ))}
            </div>
            <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={() => setActive(null)}>
              {days.map((day, index) => (
                <button
                  key={day.day}
                  type="button"
                  aria-label={label(day)}
                  onMouseEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                  className="group flex h-full min-w-0 flex-1 cursor-default items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-secondary/60"
                >
                  <span
                    className={`block w-full max-w-6 rounded-t-[4px] transition-colors ${active === index ? 'bg-secondary-hover' : 'bg-secondary'}`}
                    style={{ height: day.positions === 0 ? 0 : `max(3px, ${(day.positions / max) * 100}%)` }}
                  />
                </button>
              ))}
            </div>
            {current != null && active !== null && (
              <div
                role="status"
                className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-line bg-elevated px-2 py-1 text-xs shadow-lg"
                style={{ left: `${((active + 0.5) / days.length) * 100}%` }}
              >
                <span className="font-bold text-fg">{p.activityTooltip(current.positions, current.sessions)}</span>
                <span className="ms-1.5 text-fg-muted">{short.format(dayToDate(current.day))}</span>
              </div>
            )}
          </div>
        </div>
        <div className="ms-8 mt-1.5 flex justify-between text-[10px] text-fg-subtle" aria-hidden="true">
          <span>{days[0] !== undefined && short.format(dayToDate(days[0].day))}</span>
          <span>{days.at(-1) !== undefined && short.format(dayToDate(days.at(-1)!.day))}</span>
        </div>
      </div>
    </ChartCard>
  )
}
