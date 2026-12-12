import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '@/i18n'

/** A titled chart panel with a "show as table" view of the same numbers. */
export function ChartCard({ title, subtitle, table, children }: { title: string; subtitle: string; table: ReactNode; children: ReactNode }) {
  const { m } = useI18n()
  const [showTable, setShowTable] = useState(false)
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-panel p-5 shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-base font-bold">{title}</h2>
          <p className="text-xs text-fg-muted">{subtitle}</p>
        </div>
        <button
          type="button"
          aria-expanded={showTable}
          onClick={() => setShowTable((value) => !value)}
          className="shrink-0 rounded-md px-2 py-1 text-xs max-lg:min-h-9 font-semibold text-fg-muted transition hover:bg-elevated hover:text-fg"
        >
          {showTable ? m.progress.hideTable : m.progress.showTable}
        </button>
      </header>
      {showTable ? table : children}
    </section>
  )
}

export function ChartTable({ head, rows }: { head: readonly string[]; rows: readonly (readonly string[])[] }) {
  return (
    <div className="max-h-48 overflow-auto rounded-md border border-line">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-elevated text-xs text-fg-muted">
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className="px-3 py-1.5 text-start font-semibold">{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-line">
              {row.map((cell, column) => (
                <td key={column} className="px-3 py-1.5 tabular-nums">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
