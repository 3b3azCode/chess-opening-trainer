import { useState } from 'react'
import type { AdminDay } from '@/cloud/admin'
import { ChartCard, ChartTable } from '@/components/progress/ChartCard'
import { dayToDate, niceMax } from '@/components/progress/chart.utils'
import { Dropdown } from '@/components/ui/Dropdown'
import { useI18n } from '@/i18n'

const METRICS = ['active', 'visitors', 'signups', 'visits', 'openings', 'trainings', 'games', 'analyses'] as const
type Metric = (typeof METRICS)[number]
const RANGES = [7, 30, 90] as const

interface AdminChartProps {
  readonly days: readonly AdminDay[]
  readonly range: number
  readonly onRange: (days: number) => void
}

/** One number per day as columns from one baseline (one series, so no legend); the table holds all of them. */
export function AdminChart({ days, range, onRange }: AdminChartProps) {
  const { m, locale } = useI18n()
  const t = m.admin
  const [metric, setMetric] = useState<Metric>('active')
  const [current, setCurrent] = useState<number | null>(null)
  const short = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' })
  const dateOf = (day: AdminDay): string => short.format(dayToDate(day.day))
  const max = niceMax(Math.max(0, ...days.map((day) => day[metric])))
  const ticks = [max, max / 2, 0]
  const shown = current === null ? undefined : days[current]
  const first = days[0]
  const last = days.at(-1)
  const at = current === null ? 0 : ((current + 0.5) / days.length) * 100

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Dropdown label={t.chart.metric} value={metric} onChange={setMetric} options={METRICS.map((value) => ({ value, label: t.metrics[value] }))} className="min-w-52" />
        <Dropdown
          label={t.chart.range}
          value={String(range)}
          onChange={(value) => onRange(Number(value))}
          options={RANGES.map((value) => ({ value: String(value), label: t.chart.rangeDays(value) }))}
          className="min-w-32"
        />
      </div>
      <ChartCard
        title={t.metrics[metric]}
        subtitle={t.chart.subtitle(days.length)}
        table={
          <ChartTable
            head={[t.chart.date, ...METRICS.map((value) => t.metrics[value])]}
            rows={[...days].reverse().map((day) => [dateOf(day), ...METRICS.map((value) => String(day[value]))])}
          />
        }
      >
        <div dir="ltr" data-testid="admin-chart">
          <div className="flex h-52 gap-2">
            <div className="flex w-8 flex-col justify-between text-end text-[11px] tabular-nums text-fg-subtle" aria-hidden="true">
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
              <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={() => setCurrent(null)}>
                {days.map((day, index) => (
                  <button
                    key={day.day}
                    type="button"
                    aria-label={`${dateOf(day)}: ${t.metrics[metric]} ${day[metric]}`}
                    onMouseEnter={() => setCurrent(index)}
                    onFocus={() => setCurrent(index)}
                    onBlur={() => setCurrent(null)}
                    className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-secondary/60"
                  >
                    <span
                      className={`block w-full max-w-8 rounded-t-[4px] transition-colors ${current === index ? 'bg-secondary-hover' : 'bg-secondary'}`}
                      style={{ height: day[metric] === 0 ? 0 : `max(3px, ${(day[metric] / max) * 100}%)` }}
                    />
                  </button>
                ))}
              </div>
              {shown !== undefined && (
                <div
                  role="status"
                  dir="auto"
                  className="pointer-events-none absolute -top-2 z-10 whitespace-nowrap rounded-md border border-line bg-elevated px-2 py-1 text-xs shadow-lg"
                  // Shifts from its left to its right edge across the chart, so it never leaves the card.
                  style={{ left: `${at}%`, transform: `translate(-${at}%, -100%)` }}
                >
                  <span className="font-bold text-fg">{shown[metric]}</span>
                  <span className="ms-1.5 text-fg-muted">{dateOf(shown)}</span>
                </div>
              )}
            </div>
          </div>
          <div className="ms-10 mt-1.5 flex justify-between text-[11px] text-fg-subtle" aria-hidden="true">
            <span>{first !== undefined && dateOf(first)}</span>
            <span>{last !== undefined && dateOf(last)}</span>
          </div>
        </div>
      </ChartCard>
    </div>
  )
}
