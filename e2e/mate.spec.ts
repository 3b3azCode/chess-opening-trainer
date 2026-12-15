/** Checkmate marks on any board: only on a mate shown on screen, gone when stepping back. */
import { clickMove, expect, square, test } from './fixtures'

const SHOTS = process.env.PUZZLE_SHOTS

test("fool's mate on the analysis board: the red line to the king, emerald winner, crowns", async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) await clickMove(page, from, to)
  const badges = page.getByTestId('mate-sequence')
  await expect(badges).toBeVisible()
  await expect(page.getByTestId('mate-winner')).toHaveAttribute('data-square', 'e8')
  await expect(page.getByTestId('mate-loser')).toHaveAttribute('data-square', 'e1')
  // Only the empty f2 is marked around the white king, never an occupied square.
  // Red runs along the queen's line (g3, f2) to the king's square; nothing else turns red.
  const squareAnimation = (sq: string) =>
    square(page, sq).evaluate((el) => [el, ...el.querySelectorAll('*')].map((node) => (node as HTMLElement).style.animationName).find((name) => name) ?? '')
  for (const sq of ['g3', 'f2']) expect(await squareAnimation(sq)).toBe('mate-line-in')
  expect(await squareAnimation('e1')).toBe('mate-king-hit')
  for (const sq of ['d1', 'f1', 'd2', 'e2', 'h4']) expect(await squareAnimation(sq)).toBe('')
  // The winner's square lights emerald; the kings' pieces animate; the crowns are our own SVGs.
  expect(await squareAnimation('e8')).toBe('mate-winner-light')
  const pieceAnimation = (sq: string) => square(page, sq).locator('[data-piece]').evaluate((el) => getComputedStyle(el).animationName)
  expect(await pieceAnimation('e1')).toBe('mate-collapse')
  expect(await pieceAnimation('e8')).toBe('mate-victor')
  await expect(page.getByTestId('mate-winner').locator('[data-icon="victory-crown"]')).toBeVisible()
  await expect(page.getByTestId('mate-loser').locator('[data-icon="broken-crown"]')).toBeVisible()
  // The check glow gives way to the crimson frame.
  expect(await square(page, 'e1').evaluate((el) => el.getAttribute('style') ?? '')).not.toContain('radial-gradient')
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

test('a black-side board puts the marks on the right squares', async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) await clickMove(page, from, to)
  await page.keyboard.press('f')
  for (const id of ['mate-winner', 'mate-loser']) {
    const mark = page.getByTestId(id)
    const at = (await mark.getAttribute('data-square'))!
    const box = (await mark.boundingBox())!
    const sq = (await square(page, at).boundingBox())!
    expect(Math.abs(box.x - sq.x)).toBeLessThan(3)
    expect(Math.abs(box.y - sq.y)).toBeLessThan(3)
  }
})
