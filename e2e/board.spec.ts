/** The real board (react-chessboard), which jsdom cannot exercise: drag and drop, promotion, keys. */
import { clickMove, expect, square, test } from './fixtures'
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
