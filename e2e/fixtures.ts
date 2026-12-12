import { test as base, expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** Every test also fails on an uncaught error, a console error or a request that leaves this machine. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`))
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console: ${message.text()}`)
      })
      // Registered first, so a test's own page.route (a mocked service) wins over it.
      await page.route(
        (url) => url.hostname !== 'localhost',
        (route) => {
          problems.push(`external request: ${route.request().url()}`)
          return route.abort()
        },
      )
      await use(problems)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

export const square = (page: Page, name: string): Locator => page.getByTestId('chess-board').locator(`[data-square="${name}"]`).first()

/** Plays a move by clicking both squares. */
export async function clickMove(page: Page, from: string, to: string): Promise<void> {
  await square(page, from).click()
  await square(page, to).click()
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
}
