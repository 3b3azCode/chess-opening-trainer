import { expect, test } from '@playwright/test'

test('app shell loads and is cross-origin isolated', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Chess Opening Trainer' })).toBeVisible()
  const isolated = await page.evaluate(() => window.crossOriginIsolated)
  expect(isolated).toBe(true)
})

test('sidebar navigates to Openings', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Openings' }).click()
  await expect(page).toHaveURL(/\/openings$/)
  await expect(page.getByRole('heading', { name: 'Openings' })).toBeVisible()
})