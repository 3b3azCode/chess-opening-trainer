/** The day streak flame: only real actions light it. */
import { clickMove, expect, test } from './fixtures'

test('opening the site does not light the flame, viewing an opening does', async ({ page }) => {
  for (const path of ['/', '/openings', '/play', '/analysis/free', '/progress']) {
    await page.goto(path)
    await expect(page.locator('main')).toBeVisible()
    await expect(page.getByTestId('streak-floating')).toHaveCount(0)
  }
  await page.goto('/openings/italian-game')
  await expect(page.getByTestId('streak-celebration')).toBeVisible()
  await expect(page.getByTestId('streak-floating')).toHaveText('1')
  await expect(page.getByTestId('streak-celebration')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('streak-floating')).toHaveText('1')
  await expect(page.getByTestId('streak-celebration')).toHaveCount(0)
})

test('a move on the free board lights it too', async ({ page }) => {
  await page.goto('/analysis/free')
  await clickMove(page, 'e2', 'e4')
  await expect(page.getByTestId('streak-floating')).toHaveText('1')
})
