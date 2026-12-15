/** Checkmate marks on any board: only on a mate shown on screen, gone when stepping back. */
import { clickMove, expect, square, test } from './fixtures'

const SHOTS = process.env.PUZZLE_SHOTS

/** The animation name on a square or anything drawn inside it ('' when none). */
const squareAnimation = (page: Parameters<typeof square>[0], sq: string) =>
  square(page, sq).evaluate((el) => [el, ...el.querySelectorAll('*')].map((node) => (node as HTMLElement).style.animationName).find((name) => name) ?? '')
const pieceAnimation = (page: Parameters<typeof square>[0], sq: string) =>
  square(page, sq).locator('[data-piece]').evaluate((el) => getComputedStyle(el).animationName)

test("fool's mate on the analysis board: one checkmate badge on the mated king, no square colours", async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) await clickMove(page, from, to)
  const sequence = page.getByTestId('mate-sequence')
  await expect(sequence).toBeVisible()
  const badge = page.getByTestId('mate-loser')
  await expect(badge).toHaveCount(1)
  await expect(badge).toHaveAttribute('data-square', 'e1')
  // The badge sits on the corner of e1, inside the board.
  const [box, king] = await Promise.all([badge.boundingBox(), square(page, 'e1').boundingBox()])
  expect(box !== null && king !== null && box.x > king.x + king.width / 2 && box.y < king.y + king.height / 2).toBe(true)
  // No square light, no piece motion, no check glow on the mated king.
  for (const sq of ['e1', 'e8', 'g3', 'f2', 'd1', 'd2', 'e2', 'h4']) expect(await squareAnimation(page, sq)).toBe('')
  for (const sq of ['e1', 'e8', 'h4']) expect(await pieceAnimation(page, sq)).toBe('none')
  expect(await square(page, 'e1').evaluate((el) => el.outerHTML)).not.toContain('radial-gradient')
  const board = page.getByTestId('chess-board')
  expect(await board.evaluate((el) => `${el.style.filter}|${getComputedStyle(el).transform}`)).toBe('|none')
  if (SHOTS) {
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${SHOTS}/mate-analysis.png` })
  }

  await page.keyboard.press('ArrowLeft')
  await expect(sequence).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await expect(sequence).toBeVisible()
})

test('a smothered mate puts the badge on the king in the corner', async ({ page }) => {
  await page.goto('/analysis/free')
  await page.getByRole('button', { name: 'Import / Export' }).click()
  await page.getByLabel('Load FEN').fill('6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1')
  await page.getByRole('button', { name: 'Load' }).first().click()
  await clickMove(page, 'g5', 'f7')
  await expect(page.getByTestId('mate-sequence')).toBeVisible()
  await expect(page.getByTestId('mate-loser')).toHaveAttribute('data-square', 'h8')
  for (const sq of ['h8', 'g1', 'f7']) expect(await squareAnimation(page, sq)).toBe('')
})

test('a plain check only lights the king, with the board theme red glow', async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['e2', 'e4'], ['f7', 'f6'], ['d1', 'h5']] as const) await clickMove(page, from, to)
  const background = (sq: string) =>
    square(page, sq).evaluate((el) => [el, ...el.querySelectorAll('*')].map((node) => (node as HTMLElement).style.backgroundImage).find((image) => image) ?? '')
  const animation = (sq: string) =>
    square(page, sq).evaluate((el) => [el, ...el.querySelectorAll('*')].map((node) => (node as HTMLElement).style.animationName).find((name) => name) ?? '')
  expect(await background('e8')).toContain('radial-gradient')
  for (const sq of ['g6', 'f7']) expect(await background(sq)).toBe('')
  for (const sq of ['g6', 'f7', 'e8']) expect(await animation(sq)).toBe('')
  await expect(page.getByTestId('mate-sequence')).toHaveCount(0)
})

test('a black-side board puts the marks on the right squares', async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) await clickMove(page, from, to)
  await page.keyboard.press('f')
  // The top-right corner of the mated king's square, as the board is drawn after the flip (polled: the
  // flip and the badge's pop-in move the boxes for a moment).
  const mark = page.getByTestId('mate-loser')
  const at = (await mark.getAttribute('data-square'))!
  await expect
    .poll(async () => {
      const [box, sq] = await Promise.all([mark.boundingBox(), square(page, at).boundingBox()])
      return box !== null && sq !== null && box.x > sq.x + sq.width / 2 && box.x < sq.x + sq.width && box.y < sq.y + sq.height / 2
    })
    .toBe(true)
})
