/** Admin page (Phase 10.2): who gets in, the numbers, and the account list. */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import type { AdminDay, AdminUser } from '@/cloud/admin'
import { setCloudPortsForTests } from '@/cloud/cloud.runtime'
import { useLocaleStore } from '@/i18n'
import { ar } from '@/i18n/messages.ar'
import { en } from '@/i18n/messages.en'
import { resetAuthForTests, useAuthStore } from '@/stores/auth.store'
import { FakeCloud } from './helpers/cloud'

beforeAll(preloadAppRoutes)

const t = en.admin
const OWNER = 'owner@example.test'
const NONE = { visits: 0, openings: 0, trainings: 0, games: 0, analyses: 0 }

const day = (index: number): AdminDay => ({
  ...NONE,
  day: new Date(Date.UTC(2026, 8, 14 + index)).toISOString().slice(0, 10),
  signups: 0,
  visitors: 2,
  active: 1,
  games: index,
})
const account = (index: number): AdminUser => ({
  ...NONE,
  id: `user-${index}`,
  email: `player${index}@example.test`,
  displayName: index === 0 ? 'Ana' : null,
  confirmed: index !== 1,
  createdAt: Date.UTC(2026, 11, 1),
  lastDay: index === 1 ? null : '2026-12-12',
  activeDays: 4,
  games: 7,
})

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>
}

let cloud: FakeCloud

const signInAs = (email: string) => {
  const id = cloud.addAccount(email, 'password-1')
  cloud.current = { id, email, emailConfirmed: true }
}
const open = async (path = '/admin') => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <Where />
    </MemoryRouter>,
  )
  await act(() => useAuthStore.getState().start())
}

beforeEach(() => {
  localStorage.clear()
  useLocaleStore.setState({ locale: 'en' })
  cloud = new FakeCloud()
  cloud.admins.add(OWNER)
  cloud.reports = {
    overview: {
      users: { total: 30, confirmed: 28, newToday: 1, new7: 5, new30: 12 },
      active: { today: 3, last7: 9, last30: 20, visitorsToday: 6 },
      totals: { visits: 900, openings: 400, trainings: 300, games: 200, analyses: 100 },
    },
    days: Array.from({ length: 90 }, (_, index) => day(index)),
    users: Array.from({ length: 30 }, (_, index) => account(index)),
  }
  setCloudPortsForTests(cloud.ports())
  resetAuthForTests()
})
afterEach(() => {
  setCloudPortsForTests(null)
  resetAuthForTests()
  useLocaleStore.setState({ locale: 'en' })
})

describe('access', () => {
  it('sends an ordinary account Home and shows it no link', async () => {
    signInAs('ana@example.test')
    await open()
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/))
    expect(screen.queryByTestId('admin')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: t.nav })).not.toBeInTheDocument()
    expect(cloud.userQueries).toHaveLength(0)
  })

  it('asks a visitor to sign in', async () => {
    await open()
    expect(screen.getByTestId('where')).toHaveTextContent('/login')
    expect(screen.queryByTestId('admin')).not.toBeInTheDocument()
  })

  it('goes Home in a guest-only installation', async () => {
    setCloudPortsForTests(null)
    resetAuthForTests()
    await open()
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/)
  })

  it('gives the admin a link in the sidebar, and takes it away on sign-out', async () => {
    signInAs(OWNER)
    await open('/settings')
    expect(await screen.findByRole('link', { name: t.nav })).toHaveAttribute('href', '/admin')
    await act(() => useAuthStore.getState().signOut())
    expect(useAuthStore.getState().admin).toBeNull()
    expect(screen.queryByRole('link', { name: t.nav })).not.toBeInTheDocument()
  })
})

describe('numbers', () => {
  beforeEach(() => signInAs(OWNER))

  it('shows the totals and one column per day for the chosen number and period', async () => {
    await open()
    expect(await screen.findByTestId('admin-total')).toHaveTextContent(`${t.tiles.users}30${t.tiles.usersDetail(28)}`)
    expect(screen.getByTestId('admin-new')).toHaveTextContent(t.tiles.freshDetail(1, 12))
    expect(screen.getByTestId('admin-today')).toHaveTextContent(t.tiles.activeTodayDetail(6))
    const columns = () => within(screen.getByTestId('admin-chart')).getAllByRole('button')
    expect(columns()).toHaveLength(30)
    fireEvent.click(screen.getByRole('button', { name: new RegExp(t.chart.metric) }))
    fireEvent.click(screen.getByRole('option', { name: t.metrics.games }))
    expect(columns().at(-1)).toHaveAccessibleName(`Dec 12: ${t.metrics.games} 89`)
    fireEvent.click(screen.getByRole('button', { name: new RegExp(t.chart.range) }))
    fireEvent.click(screen.getByRole('option', { name: t.chart.rangeDays(7) }))
    await waitFor(() => expect(columns()).toHaveLength(7))
  })

  it('says when the numbers cannot be loaded, and loads them on retry', async () => {
    cloud.failNext.admin = 'network'
    await open()
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(t.failed)
    expect(screen.queryByTestId('admin-total')).not.toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: t.retry }))
    expect(await screen.findByTestId('admin-total')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('accounts', () => {
  beforeEach(() => signInAs(OWNER))

  it('lists emails and usage, page by page', async () => {
    await open()
    const table = await screen.findByTestId('admin-accounts')
    expect(within(table).getAllByRole('row')).toHaveLength(26)
    expect(within(table).getByText('player0@example.test').closest('tr')).toHaveTextContent('Ana')
    const unconfirmed = within(table).getByText('player1@example.test').closest('tr')
    expect(unconfirmed).toHaveTextContent(t.users.unconfirmed)
    expect(unconfirmed).toHaveTextContent(t.users.never)
    expect(screen.getByRole('button', { name: t.users.previous })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: t.users.next }))
    expect(await screen.findByText(t.users.page(26, 30, 30))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.users.next })).toBeDisabled()
  })

  it('searches and sorts in the database, from the first page', async () => {
    await open()
    await screen.findByTestId('admin-accounts')
    fireEvent.click(screen.getByRole('button', { name: t.users.next }))
    await screen.findByText(t.users.page(26, 30, 30))
    fireEvent.change(screen.getByRole('searchbox', { name: t.users.search }), { target: { value: ' player12 ' } })
    expect(await screen.findByText(t.users.found(1))).toBeInTheDocument()
    expect(cloud.userQueries.at(-1)).toEqual({ search: 'player12', sort: 'recent', offset: 0, pageSize: 25 })
    fireEvent.click(screen.getByRole('button', { name: new RegExp(t.users.sort) }))
    fireEvent.click(screen.getByRole('option', { name: t.users.sorts.newest }))
    await waitFor(() => expect(cloud.userQueries.at(-1)).toMatchObject({ search: 'player12', sort: 'newest' }))
    fireEvent.change(screen.getByRole('searchbox', { name: t.users.search }), { target: { value: 'nobody' } })
    expect(await screen.findByText(t.users.none)).toBeInTheDocument()
  })

  it('is available in Arabic', async () => {
    useLocaleStore.setState({ locale: 'ar' })
    await open()
    expect(await screen.findByRole('heading', { name: ar.admin.title })).toBeInTheDocument()
    expect(await screen.findByText('30 حسابًا')).toBeInTheDocument()
  })
})

it('tells people on sign-up what is counted', async () => {
  await open('/signup')
  expect(await screen.findByTestId('usage-note')).toHaveTextContent(en.auth.usageNote)
})
