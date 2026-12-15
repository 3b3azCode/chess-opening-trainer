/** Checkmate marks on any board: only on a mate shown on screen, gone when stepping back. */
import { clickMove, expect, square, test } from './fixtures'

const SHOTS = process.env.PUZZLE_SHOTS

test("fool's mate on the analysis board: the red line to the king, emerald winner", async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) await clickMove(page, from, to)
  const badges = page.getByTestId('mate-sequence')
  await expect(badges).toBeVisible()
  await expect(page.getByTestId('mate-loser')).toHaveAttribute('data-square', 'e1')
  // A soft red runs along the queen's line (g3, f2) to the king's square and stays; nothing else lights.
  const squareAnimation = (sq: string) =>
    square(page, sq).evaluate((el) => [el, ...el.querySelectorAll('*')].map((node) => (node as HTMLElement).style.animationName).find((name) => name) ?? '')
  for (const sq of ['g3', 'f2', 'e1']) expect(await squareAnimation(sq)).toBe('mate-glow-in')
  for (const sq of ['d1', 'f1', 'd2', 'e2', 'h4']) expect(await squareAnimation(sq)).toBe('')
  // The winner's square lights emerald; the kings' pieces animate.
  expect(await squareAnimation('e8')).toBe('mate-glow-in')
  const pieceAnimation = (sq: string) => square(page, sq).locator('[data-piece]').evaluate((el) => getComputedStyle(el).animationName)
  expect(await pieceAnimation('e1')).toBe('mate-collapse')
  expect(await pieceAnimation('e8')).toBe('mate-victor')
  // No crowns over the kings (removed at the user's request).
  await expect(page.locator('[data-icon]')).toHaveCount(0)
  // A soft glow, never a frame: no inset border on the line or the king.
  for (const sq of ['g3', 'f2', 'e1']) expect(await square(page, sq).evaluate((el) => el.outerHTML)).not.toContain('inset')
  if (SHOTS) {
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${SHOTS}/mate-analysis.png` })
    // Frames of the sequence, replayed by stepping back and forward.
    await page.keyboard.press('ArrowLeft')
    await expect(badges).toHaveCount(0)
    const board = page.getByTestId('chess-board')
    await page.keyboard.press('ArrowRight')
    const start = Date.now()
    for (const at of [120, 420, 750, 950, 1300]) {
      await page.waitForTimeout(Math.max(0, at - (Date.now() - start)))
      await board.screenshot({ path: `${SHOTS}/mate-frame-${at}.png` })
    }
  }

  await page.keyboard.press('ArrowLeft')
  await expect(badges).toHaveCount(0)
  expect(await pieceAnimation('e1')).toBe('none')
  expect(await squareAnimation('f2')).toBe('')
  await page.keyboard.press('ArrowRight')
  await expect(badges).toBeVisible()
})

test('a plain check lights its line for a moment, then it goes', async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['e2', 'e4'], ['f7', 'f6'], ['d1', 'h5']] as const) await clickMove(page, from, to)
  const squareAnimation = (sq: string) =>
    square(page, sq).evaluate((el) => [el, ...el.querySelectorAll('*')].map((node) => (node as HTMLElement).style.animationName).find((name) => name) ?? '')
  for (const sq of ['g6', 'f7', 'e8']) expect(await squareAnimation(sq)).toBe('check-glow-flash')
  await expect(page.getByTestId('mate-sequence')).toHaveCount(0)
  const glow = (sq: string) => square(page, sq).evaluate((el) => [el, ...el.querySelectorAll('*')].map((node) => getComputedStyle(node).getPropertyValue('--mate-glow')).find((v) => v !== '' && v !== '0') ?? '0')
  await expect.poll(() => glow('f7'), { timeout: 5000 }).toBe('0')
})

test('a black-side board puts the marks on the right squares', async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) await clickMove(page, from, to)
  await page.keyboard.press('f')
  {
    const mark = page.getByTestId('mate-loser')
    const at = (await mark.getAttribute('data-square'))!
    const box = (await mark.boundingBox())!
    const sq = (await square(page, at).boundingBox())!
    expect(Math.abs(box.x - sq.x)).toBeLessThan(3)
    expect(Math.abs(box.y - sq.y)).toBeLessThan(3)
  }
})
