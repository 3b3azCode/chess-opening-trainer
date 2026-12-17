/** Puzzles: a puzzle loads, the solution can be shown, the next puzzle follows; no sideways scroll. */
import { readdirSync, readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { clickMove, expect, expectNoHorizontalOverflow, test } from './fixtures'

// Every opening's puzzle file: the page mixes them, so the puzzle shown may come from any of them.
const DATA = {
  puzzles: readdirSync('src/puzzles/data')
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => (JSON.parse(readFileSync(`src/puzzles/data/${file}`, 'utf8')) as { puzzles: [string, string, string][] }).puzzles),
}
const movesOf = (id: string): string[] => DATA.puzzles.find(([pid]) => pid === id)![2].split(' ')
/** A legal move for the solver after the opponent's first move that is not the solution and does not mate. */
function wrongMoveOf(id: string): string {
  const [, fen, line] = DATA.puzzles.find(([pid]) => pid === id)!
  const [first, answer] = line.split(' ') as [string, string]
  const chess = new Chess(fen)
  chess.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] })
  for (const move of chess.moves({ verbose: true })) {
    const uci = move.from + move.to + (move.promotion ?? '')
    if (uci === answer || move.promotion !== undefined || move.san.endsWith('#')) continue
    return uci
  }
  throw new Error(`No wrong move for ${id}`)
}

const SHOTS = process.env.PUZZLE_SHOTS

// Screenshots only: skip the launch splash so the page itself is captured.
test.beforeEach(async ({ page }) => {
  if (SHOTS) await page.addInitScript(() => localStorage.setItem('cot.splash.seen', '1'))
})

test('plays a puzzle: opponent move, solution, next puzzle', async ({ page }) => {
  await page.goto('/puzzles')
  await expect(page.getByRole('heading', { name: 'Puzzles', level: 1 })).toBeVisible()
  const status = page.getByTestId('puzzle-status')
  await expect(status).toHaveAttribute('data-phase', 'solving')
  await expect(status).toHaveText('Your move')
  await expect(page.getByTestId('puzzle-goal')).toHaveText(/^(Checkmate in (one move|\d moves)|Win the queen|Win material|Find the best move)$/)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-desktop.png` })

  const shown = page.getByTestId('puzzle-move')
  await expect(shown).toHaveText(/\d+\.(\.\.)? \S+/)
  await page.getByRole('button', { name: 'Previous move' }).click()
  await expect(shown).toHaveText('Puzzle start')
  await expect(page.getByText('An earlier position')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-earlier.png` })
  await page.keyboard.press('ArrowRight')
  await expect(shown).toHaveText(/\d+\.(\.\.)? \S+/)

  await page.getByRole('button', { name: 'Show solution' }).click()
  await expect(status).toHaveAttribute('data-phase', 'revealed')
  await expect(page.getByRole('link', { name: 'View on Lichess' })).toHaveAttribute('href', /^https:\/\/lichess\.org\/training\//)
  await expect(page.getByTestId('puzzle-stats')).toContainText('1 tried')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-revealed.png` })

  const goal = await page.getByTestId('puzzle-goal').textContent()
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(status).toHaveAttribute('data-phase', 'solving')
  await expect(page.getByTestId('puzzle-goal')).toHaveText(goal!)
  await expect(page.getByTestId('puzzle-stats')).toContainText('1 tried')

  await page.getByRole('button', { name: 'Next puzzle' }).first().click()
  await expect(status).toHaveAttribute('data-phase', 'solving')
})

test('filters by difficulty and theme', async ({ page }) => {
  await page.goto('/puzzles')
  await page.getByRole('radio', { name: 'Hard' }).click()
  await expect(page.getByRole('radio', { name: 'Hard' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('puzzle-stats')).toContainText('480 in this selection')
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
})

test('the opening filter loads only that opening and keeps its puzzles', async ({ page }) => {
  const caro = new Set((JSON.parse(readFileSync('src/puzzles/data/caro-kann.json', 'utf8')) as { puzzles: [string][] }).puzzles.map(([id]) => id))
  const loads: string[] = []
  page.on('request', (request) => {
    const match = /\/(italian-game|caro-kann)-[\w-]+\.js/.exec(request.url())
    if (match !== null) loads.push(match[1]!)
  })
  await page.goto('/puzzles')
  await expect(page.getByTestId('puzzle-stats')).toContainText('1200 in this selection')
  await page.getByRole('button', { name: /^Opening:/ }).click()
  await page.getByRole('option', { name: 'Caro-Kann Defense' }).click()
  await expect(page.getByTestId('puzzle-stats')).toContainText('600 in this selection')
  for (let i = 0; i < 3; i++) {
    const id = (await page.getByTestId('puzzle-goal-card').getAttribute('data-puzzle-id'))!
    expect(caro.has(id), id).toBe(true)
    await page.getByRole('button', { name: /Next puzzle/ }).first().click()
  }
  // Each opening's file is its own download, fetched once.
  expect(loads.filter((name) => name === 'caro-kann')).toHaveLength(1)
})

test('fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/puzzles')
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
  await expectNoHorizontalOverflow(page)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-phone.png`, fullPage: true })
})

test('on a phone in focus mode, hint, solution and next puzzle are on screen without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/puzzles')
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  const actions = page.getByTestId('puzzle-phone-actions')
  await expect(actions.getByRole('button', { name: 'Hint' })).toBeInViewport({ ratio: 1 })
  await expect(actions.getByRole('button', { name: 'Show solution' })).toBeInViewport({ ratio: 1 })
  await expect(actions.getByRole('button', { name: /Next puzzle/ })).toBeInViewport({ ratio: 1 })
  // Once the puzzle is over, Next puzzle is the main button, still on screen.
  await actions.getByRole('button', { name: 'Show solution' }).click()
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'revealed')
  await expect(page.getByTestId('puzzle-phone-actions').getByRole('button', { name: /Next puzzle/ })).toBeInViewport({ ratio: 1 })
  await expectNoHorizontalOverflow(page)
})

test('reads in Arabic', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cot.locale', JSON.stringify({ state: { locale: 'ar' }, version: 0 })))
  await page.goto('/puzzles')
  await expect(page.getByRole('heading', { name: 'الألغاز', level: 1 })).toBeVisible()
  await expect(page.getByTestId('puzzle-status')).toHaveText('دورك')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-ar.png` })
})

for (const [width, height, sidebar] of [[1920, 1080, 'collapsed'], [1920, 1080, 'open'], [1440, 900, 'open'], [1366, 768, 'open']] as const) {
  test(`the board sits in the middle of the page at ${width}x${height}, sidebar ${sidebar}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    if (sidebar === 'collapsed') await page.addInitScript(() => localStorage.setItem('cot.ui', JSON.stringify({ state: { sidebarCollapsed: true }, version: 0 })))
    await page.goto('/puzzles')
    await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
    const board = (await page.getByTestId('chess-board').boundingBox())!
    const main = (await page.locator('main').boundingBox())!
    const offset = board.x + board.width / 2 - (main.x + main.width / 2)
    const room = main.width - 40 - 2 * (width >= 1280 ? 384 : 320) - 40
    // Centred whenever there is room for the balancing column; otherwise never smaller than before.
    if (room >= board.width) expect(Math.abs(offset)).toBeLessThan(24)
    // No player bars: on a wide enough page the board takes the full height, less the padding.
    if (width === 1920) expect(board.height).toBeGreaterThanOrEqual(height - 44)
    expect(board.y + board.height).toBeLessThanOrEqual(height)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/center-${width}-${sidebar}.png` })
    await expectNoHorizontalOverflow(page)
  })
}

test('a checkmate that solves the puzzle shows the win; no engine bar on this page', async ({ page }) => {
  await page.goto('/puzzles')
  await expect(page.getByText('Engine off')).toHaveCount(0)
  await page.getByRole('button', { name: /^Theme:/ }).click()
  await page.getByRole('option', { name: 'Checkmate' }).click()
  await expect(page.getByTestId('puzzle-goal')).toHaveAttribute('data-goal', 'mate')
  const id = (await page.getByTestId('puzzle-goal-card').getAttribute('data-puzzle-id'))!
  const moves = movesOf(id)
  for (let i = 1; i < moves.length; i += 2) {
    await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
    await clickMove(page, moves[i]!.slice(0, 2), moves[i]!.slice(2, 4))
  }
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solved')
  await expect(page.getByTestId('mate-sequence')).toBeVisible()
  // Solved on the first try: the streak counts it.
  await expect(page.getByTestId('puzzle-streak')).toHaveAttribute('aria-label', 'Streak: 1 in a row, best 1')
  await expect(page.getByTestId('confetti')).toHaveCount(0)
  // The checkmate badge sits on the top-right corner of the mated king's square (polled: it pops in).
  {
    const mark = page.getByTestId('mate-loser')
    const at = (await mark.getAttribute('data-square'))!
    const king = page.getByTestId('chess-board').locator(`[data-square="${at}"]`).first()
    await expect
      .poll(async () => {
        const [box, sq] = await Promise.all([mark.boundingBox(), king.boundingBox()])
        return box !== null && sq !== null && box.x > sq.x + sq.width / 2 && box.x < sq.x + sq.width && box.y < sq.y + sq.height / 2
      })
      .toBe(true)
    await expect(page.getByTestId('chess-board').locator(`[data-square="${at}"] [data-piece$="K"]`)).toHaveCount(1)
  }
  if (SHOTS) {
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${SHOTS}/puzzle-mate.png` })
  }
  // Retry starts again from the first move: no marks.
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByTestId('mate-sequence')).toHaveCount(0)
})

test('a wrong move lands on the board, is marked, then goes back', async ({ page }) => {
  await page.goto('/puzzles')
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
  const id = (await page.getByTestId('puzzle-goal-card').getAttribute('data-puzzle-id'))!
  const wrong = wrongMoveOf(id)
  const [from, to] = [wrong.slice(0, 2), wrong.slice(2, 4)]
  const board = page.getByTestId('chess-board')
  await clickMove(page, from, to)
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'mistake')
  await expect(page.getByTestId('puzzle-status')).toHaveText('Not this move. Try again')
  await expect(board.locator(`[data-square="${to}"] [data-piece]`)).toHaveCount(1)
  await expect(page.getByTestId('classification-overlay').locator(`[data-square="${to}"]`)).toBeVisible()
  if (SHOTS) {
    await page.waitForTimeout(250)
    await page.screenshot({ path: `${SHOTS}/puzzle-wrong.png` })
  }
  // Taken back: the piece is on its square again, the mark is gone, the solver plays on.
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
  await expect(board.locator(`[data-square="${from}"] [data-piece]`)).toHaveCount(1)
  await expect(page.getByTestId('classification-overlay')).toHaveCount(0)
  await expect(page.getByTestId('puzzle-status')).toHaveText('Not this move. Try again')
  // Once the puzzle ends, the mistake counts as a miss: with no run going, there is still no streak.
  await page.getByRole('button', { name: 'Show solution' }).click()
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'revealed')
  await expect(page.getByTestId('puzzle-streak')).toHaveCount(0)
})

/** Earlier first-try solves (ids that are not puzzles, so the page never picks them). */
const earlier = (count: number) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`seen${i}`, { first: 'solved', at: 1_765_000_000_000 + i, solvedAt: 1_765_000_000_000 + i }]))

/** Solves the puzzle on screen with its own solution moves. */
async function solveShown(page: import('@playwright/test').Page): Promise<void> {
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
  const moves = movesOf((await page.getByTestId('puzzle-goal-card').getAttribute('data-puzzle-id'))!)
  for (let i = 1; i < moves.length; i += 2) {
    await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
    await clickMove(page, moves[i]!.slice(0, 2), moves[i]!.slice(2, 4))
  }
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solved')
}

test('a streak of 3 celebrates in the panel, and the card goes away by itself', async ({ page }) => {
  await page.addInitScript((records) => localStorage.setItem('cot.puzzles', JSON.stringify({ version: 2, records })), earlier(2))
  await page.goto('/puzzles')
  await expect(page.getByTestId('puzzle-streak')).toHaveAttribute('aria-label', 'Streak: 2 in a row, best 2')
  await solveShown(page)
  await expect(page.getByTestId('streak-panel-celebration')).toHaveText('3')
  await expect(page.getByTestId('streak-board-burst')).toHaveCount(0)
  await expect(page.getByTestId('puzzle-streak')).toHaveAttribute('aria-label', 'Streak: 3 in a row, best 3')
  if (SHOTS) {
    await page.waitForTimeout(450)
    await page.screenshot({ path: `${SHOTS}/streak-panel.png` })
  }
  await expect(page.getByTestId('streak-panel-celebration')).toHaveCount(0, { timeout: 3000 })
})

test('a streak of 10 bursts over the board; a miss then freezes it', async ({ page }) => {
  await page.addInitScript((records) => localStorage.setItem('cot.puzzles', JSON.stringify({ version: 2, records })), earlier(9))
  // Screenshots only: keep the burst on screen while its frames are taken one by one.
  if (SHOTS) {
    await page.addInitScript(() => {
      const original = window.setTimeout
      window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) =>
        original(handler, ms === 2150 ? 30_000 : ms, ...rest)) as typeof window.setTimeout
    })
  }
  await page.goto('/puzzles')
  await solveShown(page)
  await expect(page.getByTestId('streak-board-burst')).toContainText('10')
  if (SHOTS) {
    // Frames of the ~2 s burst: its animations are held at exact times for each picture.
    const board = page.getByTestId('chess-board')
    for (const [index, at] of [150, 400, 800, 1000, 1150, 1500].entries()) {
      await page.evaluate((time) => {
        for (const animation of document.getAnimations()) {
          animation.pause()
          animation.currentTime = time
        }
      }, at)
      await board.screenshot({ path: `${SHOTS}/streak-board-${index + 1}.png` })
    }
  }
  if (SHOTS) return
  await expect(page.getByTestId('streak-board-burst')).toHaveCount(0, { timeout: 3000 })
  // The next puzzle, given up: the streak freezes at 10 instead of ending.
  await page.getByRole('button', { name: /Next puzzle/ }).click()
  await expect(page.getByTestId('puzzle-status')).toHaveAttribute('data-phase', 'solving')
  await page.getByRole('button', { name: 'Show solution' }).click()
  await expect(page.getByTestId('puzzle-streak')).toHaveAttribute('aria-label', 'Streak frozen at 10, best 10')
  await expect(page.getByTestId('puzzle-streak')).toHaveAttribute('data-frozen', 'true')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/streak-frozen.png` })
})

test('focus mode hides the navigation and the puzzle choice; Escape leaves it', async ({ page }) => {
  await page.goto('/puzzles')
  const sidebar = page.getByRole('complementary', { name: 'Primary' })
  await expect(sidebar).toBeVisible()
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await expect(sidebar).toHaveCount(0)
  await expect(page.getByTestId('puzzle-stats')).toHaveCount(0)
  await expect(page.getByTestId('puzzle-goal')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/puzzle-focus.png` })
  await page.keyboard.press('Escape')
  await expect(sidebar).toBeVisible()
  await expect(page.getByTestId('puzzle-stats')).toBeVisible()
})
