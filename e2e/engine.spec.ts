/** The real Stockfish build in a real browser: a game against it and a full review. */
import { clickMove, expect, test } from './fixtures'

test('Stockfish answers a move in Play and the game can be resigned', async ({ page }) => {
  await page.goto('/play')
  await page.getByRole('radio', { name: 'White' }).click()
  await page.getByTestId('level-beginner').click()
  await page.getByRole('button', { name: 'Start game' }).click()
  await clickMove(page, 'e2', 'e4')
  await expect(page.getByRole('button', { name: /^Black move 1:/ })).toBeVisible({ timeout: 45_000 })
  await page.getByRole('button', { name: 'Resign' }).click()
  await page.getByRole('button', { name: 'Yes, resign' }).click()
  await expect(page.getByTestId('play-result')).toContainText('You lost')
})

test('on a phone the start button is on screen and a game starts with the whole board in view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('/play')
  const start = page.getByRole('button', { name: 'Start game' })
  await expect(start).toBeInViewport({ ratio: 1 })
  await page.locator('main').evaluate((main) => main.scrollTo(0, main.scrollHeight))
  await start.click()
  await expect(page.getByTestId('chess-board')).toBeInViewport({ ratio: 1 })
})

test('reviews a pasted game with Stockfish and opens it again from the saved games', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/analysis')
  await page.getByRole('button', { name: 'Paste a PGN' }).click()
  await page.getByPlaceholder(/Paste the PGN/).fill('[White "Ana"]\n[Black "Ben"]\n[Result "1-0"]\n\n1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0')
  await page.getByRole('button', { name: 'Review this game' }).click()
  await expect(page.getByTestId('review-summary')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('classification-table')).toBeVisible()

  // After a reload the saved review opens without waiting for the engine or a new analysis.
  await page.reload()
  await expect(page.getByTestId('review-summary')).toBeVisible({ timeout: 5_000 })
  await page.getByRole('button', { name: 'Back to games' }).first().click()
  await expect(page.getByTestId('saved-games')).toContainText('Ben')
})
