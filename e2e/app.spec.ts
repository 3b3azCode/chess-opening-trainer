/** Shell: every section opens, at every supported size, in both languages. */
import { expect, expectNoHorizontalOverflow, test } from './fixtures'

const SECTIONS = [
  ['Openings', '/openings', 'Opening Library'],
  ['Learn', '/learn', 'Learn'],
  ['Puzzles', '/puzzles', 'Puzzles'],
  ['Play', '/play', 'Play vs Computer'],
  ['Analysis', '/analysis', 'Understand every move you play'],
  ['My Progress', '/progress', 'My Progress'],
  ['Settings', '/settings', 'Settings'],
] as const

test('opens every section from the sidebar, cross-origin isolated', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Chess Opening Trainer' })).toBeVisible()
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true)
  const sidebar = page.getByRole('complementary', { name: 'Primary' })
  for (const [label, path, heading] of SECTIONS) {
    await sidebar.getByRole('link', { name: label, exact: true }).click()
    await expect(page).toHaveURL(path)
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
  }
})

test('an unknown address goes to Home', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page).toHaveURL('/')
})

for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720], [768, 1024], [390, 844]] as const) {
  test(`no page scrolls sideways at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const path of ['/', ...SECTIONS.map(([, path]) => path), '/practice', '/openings/italian-game', '/openings/italian-game/explore', '/analysis/free']) {
      await page.goto(path)
      await expect(page.locator('main')).not.toBeEmpty()
      await expect(page.getByRole('heading').first()).toBeAttached()
      await expectNoHorizontalOverflow(page)
    }
  })
}

test('switches to Arabic (right to left) and keeps it after a reload', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('button', { name: /Language/ }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.getByRole('heading', { name: 'الإعدادات', level: 1 })).toBeVisible()
})

test('the phone tab bar and its menu navigate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page).toHaveURL('/settings')
  const bar = page.getByTestId('tab-bar')
  await bar.getByRole('link', { name: 'Puzzles', exact: true }).click()
  await expect(page).toHaveURL('/puzzles')
})

test('phones: the end of every page scrolls clear of the tab bar', async ({ page }) => {
  for (const height of [844, 568]) {
    await page.setViewportSize({ width: 390, height })
    for (const path of ['/', ...SECTIONS.map(([, path]) => path), '/practice', '/openings/italian-game', '/openings/italian-game/explore', '/analysis/free']) {
      await page.goto(path)
      await expect(page.locator('main :is(h1, h2, [data-testid="chess-board"])').first()).toBeVisible()
      const gap = await page.evaluate(() => {
        const main = document.querySelector('main')!
        main.scrollTop = main.scrollHeight
        const ends = [...main.querySelectorAll('button, a, p, li, h2, h3')]
          .filter((element) => element.checkVisibility({ opacityProperty: true }) && element.closest('.sr-only, [class*="overflow-y-auto"] [class*="overflow-y-auto"], .collapse-body:not(.is-open)') === null)
          .map((element) => element.getBoundingClientRect().bottom)
        return document.querySelector('[data-testid="tab-bar"]')!.getBoundingClientRect().top - Math.max(...ends)
      })
      expect(gap, `${path} at ${height}`).toBeGreaterThanOrEqual(0)
    }
  }
})

test('phones: the tab bar slides away while scrolling down and returns on the way up', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // The first-visit splash would take the scroll.
  await page.addInitScript(() => localStorage.setItem('cot.splash.seen', '1'))
  await page.goto('/settings')
  const bar = page.getByTestId('tab-bar')
  await expect(bar).toBeInViewport()
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await page.mouse.move(195, 400)
  await page.mouse.wheel(0, 500)
  await expect(bar).not.toBeInViewport()
  await page.mouse.wheel(0, -60)
  await expect(bar).toBeInViewport({ ratio: 1 })
})

test('board pieces are drawn at their exact size, not scaled from the SVG', async ({ page }) => {
  await page.goto('/analysis/free')
  const piece = page.getByTestId('chess-board').locator('img').first()
  await expect(piece).toHaveAttribute('src', /^data:image\/png/)
  expect(await piece.evaluate((image: HTMLImageElement) => image.naturalWidth / (image.offsetWidth * devicePixelRatio))).toBeCloseTo(1, 1)
})
