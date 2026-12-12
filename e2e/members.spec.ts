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
