import { ShieldCheck, Activity, CalendarRange, Loader2, RefreshCw, UserPlus, Users } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import type { AdminDay, AdminOverview, AdminPort } from '@/cloud/admin'
import { USAGE_KINDS } from '@/cloud/usage'
import { PageHeader } from '@/components/ui/PageHeader'
import { useI18n } from '@/i18n'
import { adminData, useAuthStore } from '@/stores/auth.store'
import { AdminChart } from './AdminChart'
import { AdminUsers } from './AdminUsers'
import { LoadFailed } from './LoadFailed'

/** /admin: only for accounts in app_admins. Everyone else goes Home, and the database refuses them anyway. */
export function AdminPage() {
  const { m } = useI18n()
  const status = useAuthStore((state) => state.status)
  const admin = useAuthStore((state) => state.admin)
  const port = adminData()
  if (status === 'signed-in' && admin === null) {
    return (
      <div className="grid h-full place-items-center" role="status" aria-label={m.admin.loading}>
        <SmoothIcon icon={Loader2} className="size-6 animate-spin text-fg-subtle" />
      </div>
    )
  }
  if (admin !== true || port === null) return <Navigate to="/" replace />
  return <Dashboard port={port} />
}

function Tile({ icon: Icon, label, value, detail, testId }: { icon: LucideIcon; label: string; value: number; detail: string; testId: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-panel p-4 shadow-sm" data-testid={testId}>
      <span className="flex items-center gap-2 text-xs font-semibold text-fg-muted">
        <SmoothIcon icon={Icon} className="size-4 shrink-0 text-secondary" />
        {label}
      </span>
      <span className="text-3xl leading-tight font-extrabold tabular-nums">{value}</span>
      <span className="text-xs text-fg-muted">{detail}</span>
    </div>
  )
}

/** Days are counted in this browser's time zone. */
const timeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

function Dashboard({ port }: { port: AdminPort }) {
  const { m } = useI18n()
  const t = m.admin
  const [tz] = useState(timeZone)
  const [range, setRange] = useState(30)
  const [refresh, setRefresh] = useState(0)
  const [numbers, setNumbers] = useState<{ readonly overview: AdminOverview; readonly days: readonly AdminDay[] } | null>(null)
  const request = `${range}|${refresh}`
  const [answered, setAnswered] = useState<{ request: string; ok: boolean } | null>(null)
  const loading = answered?.request !== request

  useEffect(() => {
    let current = true
    void Promise.all([port.overview(tz), port.daily(range, tz)]).then(([overview, days]) => {
      if (!current) return
      if (overview.ok && days.ok) setNumbers({ overview: overview.value, days: days.value })
      setAnswered({ request, ok: overview.ok && days.ok })
    })
    return () => {
      current = false
    }
  }, [port, tz, range, request])

  const again = (): void => setRefresh((value) => value + 1)

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8" data-testid="admin">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon={ShieldCheck} title={t.title} subtitle={t.subtitle} />
        <button
          type="button"
          onClick={again}
          disabled={loading}
          className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-elevated px-4 text-sm font-semibold transition-colors hover:border-secondary/50"
        >
          <SmoothIcon icon={RefreshCw} className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          {t.refresh}
        </button>
      </div>

      {!loading && !answered.ok && <LoadFailed onRetry={again} />}
      {numbers === null && loading && <p role="status" className="text-sm text-fg-muted">{t.loading}</p>}
      {numbers !== null && (
        <>
          <section aria-label={t.title}>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile icon={Users} testId="admin-total" label={t.tiles.users} value={numbers.overview.users.total} detail={t.tiles.usersDetail(numbers.overview.users.confirmed)} />
              <Tile icon={UserPlus} testId="admin-new" label={t.tiles.fresh} value={numbers.overview.users.new7} detail={t.tiles.freshDetail(numbers.overview.users.newToday, numbers.overview.users.new30)} />
              <Tile icon={Activity} testId="admin-today" label={t.tiles.activeToday} value={numbers.overview.active.today} detail={t.tiles.activeTodayDetail(numbers.overview.active.visitorsToday)} />
              <Tile icon={CalendarRange} testId="admin-week" label={t.tiles.activeWeek} value={numbers.overview.active.last7} detail={t.tiles.activeWeekDetail(numbers.overview.active.last30)} />
            </div>
            <p className="mt-2 text-xs text-fg-muted">{t.activeNote}</p>
          </section>
          <AdminChart days={numbers.days} range={range} onRange={setRange} />
          <section aria-labelledby="admin-totals" className="rounded-xl border border-line bg-panel p-5 shadow-sm">
            <h2 id="admin-totals" className="text-base font-bold">{t.totals}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-5">
              {USAGE_KINDS.map((kind) => (
                <div key={kind} className="flex flex-col-reverse justify-end">
                  <dt className="text-xs text-fg-muted">{t.metrics[kind]}</dt>
                  <dd className="text-2xl font-bold tabular-nums">{numbers.overview.totals[kind]}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      )}
      <AdminUsers port={port} tz={tz} refresh={refresh} />
    </div>
  )
}
