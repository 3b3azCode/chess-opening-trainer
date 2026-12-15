/** Checkmate marks on any board: only on a mate shown on screen, gone when stepping back. */
import { clickMove, expect, square, test } from './fixtures'

const SHOTS = process.env.PUZZLE_SHOTS

test("fool's mate on the analysis board: crimson blocked square, emerald king, badges", async ({ page }) => {
  await page.goto('/analysis/free')
  for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']] as const) await clickMove(page, from, to)
  const badges = page.getByTestId('mate-badges')
  await expect(badges).toBeVisible()
  await expect(page.getByTestId('mate-winner')).toHaveAttribute('data-square', 'e8')
  await expect(page.getByTestId('mate-loser')).toHaveAttribute('data-square', 'e1')
  // Only the empty f2 is marked around the white king, never an occupied square.
  // The square styles land on the square element or the one inside it.
  const animation = (sq: string) =>
    square(page, sq).evaluate((el) => [el, ...el.querySelectorAll('*')].map((node) => (node as HTMLElement).style.animationName).find((name) => name) ?? '')
  await expect.poll(() => animation('f2')).toBe('mate-blocked-in')
  for (const sq of ['d1', 'f1', 'd2', 'e2']) expect(await animation(sq)).toBe('')
  expect(await animation('e8')).toBe('mate-winner-pulse')
  if (SHOTS) {
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${SHOTS}/mate-analysis.png` })
  }

  await page.keyboard.press('ArrowLeft')
  await expect(badges).toHaveCount(0)
  expect(await animation('f2')).toBe('')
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
