/**
 * The learning journey (learning flow redesign), on the two-line Maróczy variation of the Caro-Kann:
 * Learn a line -> Train it -> Learn the next line -> the variation is complete -> Practice the whole
 * variation -> Learn the next variation. Progress survives a reload; the browser's back button works;
 * the cards fit a phone in Arabic.
 */
import type { Page } from '@playwright/test'
import { expect, expectNoHorizontalOverflow, test } from './fixtures'

const EXPLORE = '/openings/caro-kann/explore?variation=caro.maroczy'

/** Reads the line on screen to its last move. */
async function readToEnd(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Last move' }).first().click()
  await expect(page.getByTestId('line-complete')).toBeVisible()
}

/** Plays a whole Train lesson with "Show the move" until the summary appears. */
async function trainToEnd(page: Page): Promise<void> {
  const summary = page.getByTestId('session-summary')
  for (let i = 0; i < 80 && !(await summary.isVisible()); i++) {
    const show = page.getByRole('button', { name: 'Show the move' })
    if ((await show.isVisible()) && (await show.isEnabled())) await show.click()
    else await page.waitForTimeout(150)
  }
  await expect(summary).toBeVisible()
}

test('learn, train, learn the next line, complete the variation, practice it, then the next variation', async ({ page }) => {
  test.setTimeout(90_000)
  // 1. Learn the main line.
  await page.goto(`${EXPLORE}&line=ck.maroczy.main`)
  await expect(page.getByTestId('line-select')).toBeVisible()
  await readToEnd(page)
  await expect(page.getByTestId('line-complete')).toHaveAttribute('data-stage', 'learn')
  await expect(page.getByTestId('variation-complete')).toHaveCount(0)
  await expect(page.getByTestId('stage-stepper').locator('[data-stage="learn"]')).toHaveAttribute('data-done', 'true')

  // 2. Train the same line from the stepper.
  await page.getByTestId('stage-stepper').locator('[data-stage="train"]').click()
  await expect(page).toHaveURL(/\/learn\?.*line=ck\.maroczy\.main/)
  await trainToEnd(page)
  await expect(page.getByTestId('line-complete')).toHaveAttribute('data-stage', 'train')
  const learnNext = page.getByTestId('summary-learn-next')
  await expect(learnNext).toContainText('Learn next:')

  // 3. Learn the next line (the suggestion, never forced): back in the explorer on the other line.
  await learnNext.click()
  await expect(page).toHaveURL(/explore\?variation=caro\.maroczy&line=ck\.maroczy\.be3/)
  await readToEnd(page)

  // 4. Every line is learned: the gold variation card, with real counts.
  const variation = page.getByTestId('variation-complete')
  await expect(variation).toBeVisible()
  await expect(variation.locator('li[data-stage="learn"]')).toContainText('2/2')
  await expect(variation.locator('li[data-stage="train"]')).toContainText('1/2')

  // 5. Progress survives a reload.
  await page.reload()
  await expect(page.getByTestId('explorer-line-progress')).toContainText('2 of 2 lines learned')

  // 6. Practice the whole variation from the card, then come back with the browser's back button.
  await page.getByRole('button', { name: 'Last move' }).first().click()
  await page.getByTestId('practice-variation').click()
  await expect(page).toHaveURL(/\/practice\?.*mode=drill/)
  await expect(page.getByTestId('stage-stepper')).toHaveAttribute('data-current', 'practice')
  await page.goBack()
  await expect(page).toHaveURL(/explore\?variation=caro\.maroczy/)

  // 7. Learn the next variation.
  await page.getByRole('button', { name: 'Last move' }).first().click()
  await page.getByTestId('learn-next-variation').click()
  await expect(page.getByTestId('variation-select')).not.toContainText('Maróczy')
})

test('the completion cards fit a phone in Arabic', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    localStorage.setItem('cot.locale', JSON.stringify({ state: { locale: 'ar' }, version: 0 }))
    // The other line is already learned, so reading this one completes the variation.
    localStorage.setItem('cot.progress', JSON.stringify({ version: 1, cards: {}, sessions: [], lines: {}, learned: {}, explored: { 'caro-kann|ck.maroczy.be3': 1 }, ingested: [] }))
  })
  await page.goto(`${EXPLORE}&line=ck.maroczy.main`)
  await page.getByRole('button', { name: 'آخر نقلة' }).first().click()
  await expect(page.getByTestId('variation-complete')).toContainText('اكتملت التفريعة')
  await expect(page.getByTestId('line-complete')).toContainText('تعلّمت الخط')
  await expectNoHorizontalOverflow(page)
})
