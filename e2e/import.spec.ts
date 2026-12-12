/** Game import against mocked Chess.com and Lichess answers (no request leaves this machine). */
import { expect, test } from './fixtures'

const PGN = '[Event "x"]\n\n1. e4 e5 2. Nf3 Nc6 *'

test('lists Lichess games', async ({ page }) => {
  await page.route('https://lichess.org/**', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*', 'content-type': 'application/x-ndjson' },
      body: `${JSON.stringify({
        id: 'abcd1234', rated: true, variant: 'standard', speed: 'blitz', createdAt: 1000, lastMoveAt: 2000, status: 'mate', winner: 'white',
        players: { white: { user: { name: 'Alice' }, rating: 1500 }, black: { user: { name: 'Bob' }, rating: 1600 } },
        clock: { initial: 180, increment: 2 }, pgn: PGN,
      })}\n`,
    }),
  )
  await page.goto('/analysis')
  await page.getByRole('radio', { name: 'Lichess' }).click()
  await page.getByPlaceholder('Username').fill('Alice')
  await page.getByRole('button', { name: 'Get games' }).click()
  await expect(page.getByTestId('game-list')).toContainText('Bob')
})

test('explains an unreachable service and keeps PGN import available', async ({ page, problems }) => {
  await page.route('https://api.chess.com/**', (route) => route.abort())
  await page.goto('/analysis')
  await page.getByRole('radio', { name: 'Chess.com' }).click()
  await page.getByPlaceholder('Username').fill('Alice')
  await page.getByRole('button', { name: 'Get games' }).click()
  await expect(page.getByTestId('games-error')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Paste a PGN' })).toBeVisible()
  // The browser itself logs the failed request.
  problems.splice(0, problems.length, ...problems.filter((text) => !text.includes('Failed to load resource')))
})
