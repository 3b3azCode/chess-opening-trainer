/** The real board (react-chessboard), which jsdom cannot exercise: drag and drop, promotion, keys. */
import { clickMove, expect, expectNoHorizontalOverflow, square, test } from './fixtures'
import type { Page } from '@playwright/test'

const piece = (page: Page, name: string) => square(page, name).locator('[data-piece]')

/** In steps, like a hand: the board starts a drag only after the pointer has moved. */
async function drag(page: Page, from: string, to: string): Promise<void> {
  // hover() waits until the page has finished moving in.
  await square(page, from).hover()
  const center = async (name: string) => {
    const box = (await square(page, name).boundingBox())!
    return [box.x + box.width / 2, box.y + box.height / 2] as const
  }
  const [start, end] = [await center(from), await center(to)]
  await page.mouse.move(...start)
  await page.mouse.down()
  await page.mouse.move(...end, { steps: 12 })
  await page.mouse.up()
}

async function loadFen(page: Page, fen: string): Promise<void> {
  await page.getByText('Import / Export').click()
  const field = page.getByLabel('Load FEN')
  await field.fill(fen)
  await field.press('Enter')
}

test('drag and drop plays a legal move and returns a piece from an illegal one', async ({ page }) => {
  await page.goto('/analysis/free')
  await drag(page, 'e2', 'e4')
  await expect(piece(page, 'e4')).toBeVisible()
  await expect(piece(page, 'e2')).toHaveCount(0)

  await drag(page, 'd7', 'd2')
  await expect(piece(page, 'd7')).toBeVisible()
  await clickMove(page, 'd7', 'd5')
  await clickMove(page, 'e4', 'd5')
  await expect(page.getByRole('button', { name: /exd5/ }).first()).toBeVisible()
})

test('steps through the game with the keyboard', async ({ page }) => {
  await page.goto('/analysis/free')
  await clickMove(page, 'e2', 'e4')
  await clickMove(page, 'e7', 'e5')
  await page.keyboard.press('Home')
  await expect(piece(page, 'e2')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(piece(page, 'e4')).toBeVisible()
  await expect(piece(page, 'e7')).toBeVisible()
  await page.keyboard.press('End')
  await expect(piece(page, 'e5')).toBeVisible()
})

test('asks for the promotion piece; cancel puts the pawn back', async ({ page }) => {
  await page.goto('/analysis/free')
  await loadFen(page, '4k3/P7/8/8/8/8/8/4K3 w - - 0 1')
  await clickMove(page, 'a7', 'a8')
  await page.keyboard.press('Escape')
  await expect(piece(page, 'a7')).toBeVisible()
  await clickMove(page, 'a7', 'a8')
  await page.getByRole('button', { name: 'Promote to knight' }).click()
  await expect(square(page, 'a8').locator('[data-piece="wN"]')).toBeVisible()
})

// The analysis board itself (not board and evaluation bar together) sits in the middle of the page,
// with the panel beside it, in both reading directions. The app sidebar is collapsed and the page is a
// little shorter (a smaller board) so there is room for the balancing column, which is wider in Arabic
// (the evaluation bar stays on the board's left); with less room it gives way and the board keeps its size.
for (const locale of ['en', 'ar'] as const) {
  test(`the analysis board sits in the middle of the page at 1920x1000 (${locale})`, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 })
    await page.addInitScript((l) => {
      localStorage.setItem('cot.locale', JSON.stringify({ state: { locale: l }, version: 0 }))
      localStorage.setItem('cot.ui', JSON.stringify({ state: { sidebarCollapsed: true }, version: 0 }))
    }, locale)
    await page.goto('/analysis/free')
    const board = page.getByTestId('chess-board')
    await expect(board).toBeVisible()
    const main = (await page.locator('main').boundingBox())!
    await expect
      .poll(async () => {
        const box = (await board.boundingBox())!
        return Math.abs(box.x + box.width / 2 - (main.x + main.width / 2))
      })
      .toBeLessThan(3)
    const [box, panel] = await Promise.all([board.boundingBox(), page.locator('main aside').boundingBox()])
    // The panel is on the board's right in English and on its left in Arabic.
    if (locale === 'en') expect(panel!.x).toBeGreaterThan(box!.x + box!.width)
    else expect(panel!.x + panel!.width).toBeLessThan(box!.x)
    await expectNoHorizontalOverflow(page)
  })
}
