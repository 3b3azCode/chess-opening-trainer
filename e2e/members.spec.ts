/** A build with accounts: public landing page and the members-only gate. Supabase is mocked. */
import { expect, expectNoHorizontalOverflow, test } from './fixtures'

test('a visitor sees the landing page, on desktop and phone', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('landing')).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await expectNoHorizontalOverflow(page)
  await expect(page.getByRole('complementary', { name: 'Primary' })).toHaveCount(0)
})

test('a visitor reviews a game without an account, on desktop and phone', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Analysis' }).click()
  await expect(page).toHaveURL('/analysis')
  await expect(page.getByTestId('game-import')).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Primary' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Paste a PGN' }).click()
  await page.getByPlaceholder(/Paste the PGN/).fill('[White "Ana"]\n[Black "Ben"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0')
  await page.getByRole('button', { name: 'Review this game' }).click()
  await expect(page.getByTestId('review-summary')).toBeVisible({ timeout: 120_000 })
  await page.setViewportSize({ width: 390, height: 844 })
  await expectNoHorizontalOverflow(page)

  await page.goto('/analysis/free')
  await expect(page.getByTestId('chess-board')).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('link', { name: 'How it works' }).first().click()
  await expect(page).toHaveURL('/#how-it-works')
  await expect(page.locator('#how-it-works')).toBeInViewport()
})

test('an app link asks for sign-in, remembers the page and reports wrong details', async ({ page, problems }) => {
  await page.route('https://supabase.example.test/**', (route) =>
    route.fulfill({
      status: route.request().method() === 'OPTIONS' ? 204 : 400,
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }),
    }),
  )
  await page.goto('/practice')
  await expect(page).toHaveURL('/login?next=%2Fpractice')
  await page.getByLabel('Email').fill('ana@example.test')
  await page.getByLabel('Password', { exact: true }).fill('not-the-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByText('Wrong email or password.')).toBeVisible()
  // The browser itself logs the 400 answer.
  problems.splice(0, problems.length, ...problems.filter((text) => !text.includes('Failed to load resource')))
})

test('the admin sees the numbers and every account, on desktop and phone', async ({ page }) => {
  const email = 'owner@example.test'
  await page.addInitScript((address) => {
    const part = (value: object): string => btoa(JSON.stringify(value)).replace(/=/g, '')
    const exp = Math.floor(Date.now() / 1000) + 36_000
    const user = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: address, app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z', email_confirmed_at: '2026-01-01T00:00:00Z' }
    localStorage.setItem('cot.splash.seen', '1')
    localStorage.setItem('cot.auth', JSON.stringify({ access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, exp, role: 'authenticated' })}.c2ln`, refresh_token: 'test', token_type: 'bearer', expires_in: 36_000, expires_at: exp, user }))
  }, email)
  const reports: Record<string, (args: { days?: number }) => unknown> = {
    is_admin: () => true,
    admin_overview: () => ({
      users: { total: 3, confirmed: 2, newToday: 1, new7: 1, new30: 2 },
      active: { today: 2, last7: 3, last30: 3, visitorsToday: 2 },
      totals: { visits: 412, openings: 230, trainings: 118, games: 47, analyses: 36 },
    }),
    admin_daily: ({ days = 30 }) =>
      Array.from({ length: days }, (_, index) => ({
        day: new Date(Date.now() - (days - 1 - index) * 86_400_000).toISOString().slice(0, 10),
        signups: index % 11 === 0 ? 1 : 0, visitors: index % 4, active: index % 3, visits: index, openings: index, trainings: 1, games: 0, analyses: 0,
      })),
    admin_users: () =>
      [email, 'a.long.address.of.a.chess.player@mail.example.test', 'new@example.test'].map((address, index) => ({
        id: `user-${index}`, email: address, display_name: index === 0 ? 'Owner' : null, created_at: '2026-11-02T10:00:00Z', confirmed: index !== 2,
        last_sign_in_at: null, last_day: index === 2 ? null : '2026-12-12', active_days: 12, visits: 140, openings: 80, trainings: 40, games: 15, analyses: 9, matches: 3,
      })),
  }
  await page.route('https://supabase.example.test/**', async (route) => {
    const request = route.request()
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const report = reports[new URL(request.url()).pathname.split('/').at(-1) ?? '']
    return route.fulfill({ headers, json: report === undefined ? [] : report((request.postDataJSON() ?? {}) as { days?: number }) })
  })
  await page.goto('/settings')
  await page.getByRole('link', { name: 'Admin', exact: true }).click()
  await expect(page.getByTestId('admin-total')).toContainText('2 with a confirmed email')
  await expect(page.getByTestId('admin-accounts').getByRole('row')).toHaveCount(4)
  await expectNoHorizontalOverflow(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByTestId('admin-accounts').getByRole('listitem')).toHaveCount(3)
  // Phones: email, name and joining date; the rest opens with the arrow.
  const owner = page.getByRole('button', { name: /owner@example\.test/ })
  await expect(owner).toContainText('Nov 2, 2026')
  await expect(owner).toHaveAttribute('aria-expanded', 'false')
  await owner.click()
  await expect(owner).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('listitem').filter({ has: owner }).getByRole('definition').filter({ hasText: /^140$/ })).toBeVisible()
  await expectNoHorizontalOverflow(page)
})
