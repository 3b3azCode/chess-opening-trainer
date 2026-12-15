import { ChevronDown, Loader2, Search } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect, useId, useState } from 'react'
import type { AdminPort, AdminSort, AdminUser, AdminUserPage } from '@/cloud/admin'
import { USAGE_KINDS } from '@/cloud/usage'
import { dayToDate } from '@/components/progress/chart.utils'
import { Dropdown } from '@/components/ui/Dropdown'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useI18n } from '@/i18n'
import { LoadFailed } from './LoadFailed'

const PAGE_SIZE = 25
/** Next to the sidebar, the nine columns need this much room; below it each account is a card. */
const CARDS_QUERY = '(max-width: 1279.98px)'
/** Phones: one line per account, and its numbers open below it. */
const PHONE_QUERY = '(max-width: 767.98px)'
const SEARCH_DELAY_MS = 300
const SORTS: readonly AdminSort[] = ['recent', 'newest', 'email']
const PAGER = 'h-11 rounded-lg border border-line bg-elevated px-4 text-sm font-semibold transition-colors enabled:hover:border-fg-subtle/50 disabled:opacity-50'

interface Fact {
  label: string
  value: string | number
}

function Facts({ facts, className }: { facts: readonly Fact[]; className: string }) {
  return (
    <dl className={`grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4 ${className}`}>
      {facts.map(({ label, value }) => (
        <div key={label}>
          <dt className="text-xs text-fg-muted">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Email, name and joining date; everything else opens with the arrow. */
function PhoneRow({ user, joined, facts }: { user: AdminUser; joined: string; facts: readonly Fact[] }) {
  const { m } = useI18n()
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={id}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start outline-none transition-colors active:bg-fg/5 focus-visible:bg-fg/5"
      >
        <span className="min-w-0 flex-1">
          <span className={`block text-sm font-semibold ${open ? 'break-all' : 'truncate'}`}><bdi dir="ltr">{user.email}</bdi></span>
          {user.displayName !== null && <span className="block truncate text-xs text-fg-muted"><bdi>{user.displayName}</bdi></span>}
        </span>
        <span className="shrink-0 text-xs tabular-nums text-fg-muted">
          <span className="sr-only">{m.admin.users.joined} </span>
          {joined}
        </span>
        <SmoothIcon icon={ChevronDown} className={`size-4 shrink-0 text-fg-subtle transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={id} inert={!open} className={`collapse-body ${open ? 'is-open' : ''}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="px-4 pb-4">
            {!user.confirmed && <p className="mb-2 text-xs font-semibold text-warning">{m.admin.users.unconfirmed}</p>}
            <Facts facts={facts} className="rounded-lg bg-fg/4 p-3" />
          </div>
        </div>
      </div>
    </li>
  )
}

/** Accounts with their usage: searched, sorted and paged by the database. */
export function AdminUsers({ port, tz, refresh }: { port: AdminPort; tz: string; refresh: number }) {
  const { m, locale } = useI18n()
  const t = m.admin.users
  const cards = useMediaQuery(CARDS_QUERY)
  const phone = useMediaQuery(PHONE_QUERY)
  const [typed, setTyped] = useState('')
  const [query, setQuery] = useState<{ search: string; sort: AdminSort; offset: number }>({ search: '', sort: 'recent', offset: 0 })
  const [page, setPage] = useState<AdminUserPage | null>(null)
  const [attempt, setAttempt] = useState(0)
  const request = `${query.search}|${query.sort}|${query.offset}|${attempt}|${refresh}`
  const [answered, setAnswered] = useState<{ request: string; ok: boolean } | null>(null)
  const loading = answered?.request !== request
  const failed = !loading && !answered.ok

  useEffect(() => {
    const search = typed.trim()
    const timer = setTimeout(() => setQuery((q) => (q.search === search ? q : { ...q, search, offset: 0 })), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [typed])

  useEffect(() => {
    let current = true
    void port.users({ ...query, pageSize: PAGE_SIZE }, tz).then((result) => {
      if (!current) return
      if (result.ok) setPage(result.value)
      setAnswered({ request, ok: result.ok })
    })
    return () => {
      current = false
    }
  }, [port, tz, query, request])

  const date = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' })
  const joined = (user: AdminUser): string => (Number.isNaN(user.createdAt) ? '—' : date.format(user.createdAt))
  const lastUsed = (user: AdminUser): string => (user.lastDay === null ? t.never : date.format(dayToDate(user.lastDay)))
  const users = page?.users ?? []
  const matches = page?.matches ?? 0
  const { offset } = query
  const move = (to: number): void => setQuery((q) => ({ ...q, offset: Math.max(0, to) }))

  const numbers = (user: AdminUser): Fact[] => [
    { label: t.lastDay, value: lastUsed(user) },
    { label: t.activeDays, value: user.activeDays },
    ...USAGE_KINDS.map((kind) => ({ label: m.admin.metrics[kind], value: user[kind] })),
  ]

  const identity = (user: AdminUser) => (
    <div className="min-w-0">
      <p className="font-semibold break-all"><bdi dir="ltr">{user.email}</bdi></p>
      <p className="flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
        {user.displayName !== null && <bdi>{user.displayName}</bdi>}
        {!user.confirmed && <span className="font-semibold text-warning">{t.unconfirmed}</span>}
      </p>
    </div>
  )

  return (
    <section aria-labelledby="admin-accounts" aria-busy={loading} className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="admin-accounts" className="text-lg font-bold">{t.title}</h2>
        {page !== null && <p className="text-sm text-fg-muted" role="status">{t.found(matches)}</p>}
        {loading && <SmoothIcon icon={Loader2} className="size-4 animate-spin self-center text-fg-subtle" />}
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-60 flex-1 sm:max-w-sm">
          <span className="sr-only">{t.search}</span>
          <SmoothIcon icon={Search} className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-fg-subtle" />
          <input
            type="search"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder={t.search}
            autoComplete="off"
            className="h-11 w-full rounded-lg border border-line bg-panel ps-9 pe-3 text-sm placeholder:text-fg-subtle"
          />
        </label>
        <Dropdown
          label={t.sort}
          value={query.sort}
          onChange={(sort) => setQuery((q) => ({ ...q, sort, offset: 0 }))}
          options={SORTS.map((value) => ({ value, label: t.sorts[value] }))}
          className="min-w-40"
        />
      </div>

      {failed ? (
        <LoadFailed onRetry={() => setAttempt((value) => value + 1)} />
      ) : page === null ? null : users.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-sm text-fg-muted">{t.none}</p>
      ) : phone ? (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel shadow-sm" data-testid="admin-accounts">
          {users.map((user) => (
            <PhoneRow key={user.id} user={user} joined={joined(user)} facts={numbers(user)} />
          ))}
        </ul>
      ) : cards ? (
        <ul className="flex flex-col gap-3" data-testid="admin-accounts">
          {users.map((user) => (
            <li key={user.id} className="rounded-xl border border-line bg-panel p-4 shadow-sm">
              {identity(user)}
              <Facts facts={[{ label: t.joined, value: joined(user) }, ...numbers(user)]} className="mt-3" />
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-panel shadow-sm">
          <table className="w-full text-sm" data-testid="admin-accounts">
            <thead className="bg-elevated text-xs text-fg-muted">
              <tr>
                {[t.email, t.joined, t.lastDay, t.activeDays, ...USAGE_KINDS.map((kind) => m.admin.metrics[kind])].map((label) => (
                  <th key={label} scope="col" className="px-3 py-2.5 text-start align-bottom font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-t border-line">
                  <td className="min-w-52 px-3 py-2.5">{identity(user)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{joined(user)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">{lastUsed(user)}</td>
                  {[user.activeDays, ...USAGE_KINDS.map((kind) => user[kind])].map((value, index) => (
                    <td key={index} className="px-3 py-2.5 tabular-nums">{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!failed && (matches > PAGE_SIZE || offset > 0) && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {users.length > 0 && <span className="text-sm tabular-nums text-fg-muted">{t.page(offset + 1, offset + users.length, matches)}</span>}
          <button type="button" className={PAGER} disabled={offset === 0 || loading} onClick={() => move(offset - PAGE_SIZE)}>{t.previous}</button>
          <button type="button" className={PAGER} disabled={offset + PAGE_SIZE >= matches || loading} onClick={() => move(offset + PAGE_SIZE)}>{t.next}</button>
        </div>
      )}
    </section>
  )
}
