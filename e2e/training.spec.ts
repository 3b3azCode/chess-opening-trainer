/** Learn and Practice on the real Italian Game data, and what they leave in My Progress. */
import { clickMove, expect, test } from './fixtures'

const SESSION = 'run=1&scope=variation:italian.giuoco-piano.pianissimo&delay=0&engine=0'

test('library → lesson → complete line', async ({ page }) => {
  await page.goto('/openings')
  await page.getByTestId('opening-card').first().getByRole('link').first().click()
  await expect(page).toHaveURL(/\/openings\/italian-game/)

  await page.goto(`/learn?${SESSION}`)
  await expect(page.getByTestId('recommended-move')).toHaveText('e4')
  await clickMove(page, 'e2', 'e4')
  await expect(page.getByTestId('recommended-move')).toHaveText('Nf3')
  const show = page.getByRole('button', { name: 'Show the move' })
  await expect(async () => {
    if (await show.isEnabled({ timeout: 200 }).catch(() => false)) await show.click({ timeout: 500 })
    await expect(page.getByTestId('session-summary')).toBeVisible({ timeout: 100 })
  }).toPass({ timeout: 40_000, intervals: [100] })
})

test('practice: a wrong move is not recorded as played, results reach My Progress and survive a reload', async ({ page }) => {
  await page.goto(`/practice?${SESSION}&mode=guided&strategy=fixed&length=1`)
  const feedback = page.getByTestId('training-feedback')
  await clickMove(page, 'a2', 'a3')
  // 1.a3 has a name in the lichess dataset, so it is a book move, only not one of this variation.
  await expect(feedback).toHaveAttribute('data-feedback', 'outside-selection')
  await page.getByRole('button', { name: 'Try again' }).click()
  await clickMove(page, 'e2', 'e4')
  await expect(page.getByTestId('training-status')).toHaveAttribute('data-phase', 'awaiting-move')
  await clickMove(page, 'g1', 'f3')

  // The rest with "Show the answer", as a learner who is stuck would: read the squares, play them.
  const summary = page.getByTestId('session-summary')
  const status = page.getByTestId('training-status')
  for (let move = 0; move < 30 && !(await summary.isVisible()); move += 1) {
    await page.getByRole('button', { name: 'Show the answer' }).click()
    const hint = (await page.getByTestId('hint-list').textContent()) ?? ''
    const [, from, to] = /From ([a-h][1-8]) to ([a-h][1-8])/.exec(hint) ?? []
    expect(from, hint).toBeDefined()
    await clickMove(page, from!, to!)
    // The opponent has replied (no hint is open for the next move yet), or the session is over.
    await expect(summary.or(status.and(page.locator('[data-phase="awaiting-move"]')))).toBeVisible()
    await expect(page.getByTestId('hint-list')).toHaveCount(0)
  }
  await expect(summary).toBeVisible()

  await page.getByRole('link', { name: 'My Progress', exact: true }).first().click()
  await expect(page.getByTestId('tile-streak')).toContainText('1')
  const recall = await page.getByTestId('tile-recall').textContent()
  await page.reload()
  await expect(page.getByTestId('tile-recall')).toHaveText(recall ?? '')
})
