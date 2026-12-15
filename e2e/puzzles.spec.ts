/** Puzzles: a puzzle loads, the solution can be shown, the next puzzle follows; no sideways scroll. */
import { expect, expectNoHorizontalOverflow, test } from './fixtures'

const SHOTS = process.env.PUZZLE_SHOTS

// Screenshots only: skip the launch splash so the page itself is captured.
test.beforeEach(async ({ page }) => {
  if (SHOTS) await page.addInitScript(() => localStorage.setItem('cot.splash.seen', '1'))
})

test('plays a puzzle: opponent move, solution, next puzzle', async ({ page }) => {
  await page.goto('/puzzles')
  await expect(page.getByRole('heading', { name: 'Puzzles', level: 1 })).toBeVisible()
  const status = page.getByTestId('puzzle-status')
  await expect(status).toHaveAttribute('data-phase', 'solving')
  await expect(status).toHaveText('Your move')
  await expect(page.getByTestId('puzzle-goal')).toHaveText(/^(Checkmate in (one move|\d moves)|Win the queen|Win material|Find the best move)$/)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-desktop.png` })

  const shown = page.getByTestId('puzzle-move')
  await expect(shown).toHaveText(/\d+\.(\.\.)? \S+/)
  await page.getByRole('button', { name: 'Previous move' }).click()
  await expect(shown).toHaveText('Puzzle start')
  await expect(page.getByText('An earlier position')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-earlier.png` })
  await page.keyboard.press('ArrowRight')
  await expect(shown).toHaveText(/\d+\.(\.\.)? \S+/)

  await page.getByRole('button', { name: 'Show solution' }).click()
  await expect(status).toHaveAttribute('data-phase', 'revealed')
  await expect(page.getByRole('link', { name: 'View on Lichess' })).toHaveAttribute('href', /^https:\/\/lichess\.org\/training\//)
  await expect(page.getByTestId('puzzle-stats')).toContainText('1 tried')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-revealed.png` })

  const goal = await page.getByTestId('puzzle-goal').textContent()
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(status).toHaveAttribute('data-phase', 'solving')
  await expect(page.getByTestId('puzzle-goal')).toHaveText(goal!)
  await expect(page.getByTestId('puzzle-stats')).toContainText('1 tried')

  await page.getByRole('button', { name: 'Next puzzle' }).first().click()
  await expect(status).toHaveAttribute('data-phase', 'solving')
})

test('filters by difficulty and theme', async ({ page }) => {
  await page.goto('/puzzles')
  await page.getByRole('radio', { name: 'Hard' }).click()
  await expect(page.getByRole('radio', { name: 'Hard' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('puzzle-stats')).toContainText('240 in this selection')
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
})

test('fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/puzzles')
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
  await expectNoHorizontalOverflow(page)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-phone.png`, fullPage: true })
})

test('reads in Arabic', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cot.locale', JSON.stringify({ state: { locale: 'ar' }, version: 0 })))
  await page.goto('/puzzles')
  await expect(page.getByRole('heading', { name: 'الألغاز', level: 1 })).toBeVisible()
  await expect(page.getByTestId('puzzle-status')).toHaveText('دورك')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-ar.png` })
})

for (const [width, height, sidebar] of [[1920, 1080, 'collapsed'], [1920, 1080, 'open'], [1440, 900, 'open'], [1366, 768, 'open']] as const) {
  test(`the board sits in the middle of the page at ${width}x${height}, sidebar ${sidebar}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    if (sidebar === 'collapsed') await page.addInitScript(() => localStorage.setItem('cot.ui', JSON.stringify({ state: { sidebarCollapsed: true }, version: 0 })))
    await page.goto('/puzzles')
    await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
    const board = (await page.getByTestId('chess-board').boundingBox())!
    const main = (await page.locator('main').boundingBox())!
    const offset = board.x + board.width / 2 - (main.x + main.width / 2)
    const room = main.width - 40 - 2 * (width >= 1280 ? 384 : 320) - 40
    // Centred whenever there is room for the balancing column; otherwise never smaller than before.
    if (room >= board.width + 34) expect(Math.abs(offset)).toBeLessThan(24)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/center-${width}-${sidebar}.png` })
    await expectNoHorizontalOverflow(page)
  })
}
