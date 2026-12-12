/** Settings persist, and the progress backup makes a real round trip through a downloaded file. */
import { readFile } from 'node:fs/promises'
import { expect, square, test } from './fixtures'

test('a board color applies to the real boards and survives a reload', async ({ page }) => {
  await page.goto('/settings')
  await page.getByText('Brown', { exact: true }).click()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Brown' })).toBeChecked()
  const color = (name: string) => square(page, name).evaluate((element) => getComputedStyle(element).backgroundColor)
  const brown = await color('a1')
  await page.goto('/analysis/free')
  await expect(square(page, 'a1')).toBeVisible()
  expect(await color('a1')).toBe(brown)
})

test('progress: export, delete, import', async ({ page }) => {
  const now = Date.now()
  const key = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'
  const file = {
    app: 'chess-opening-trainer', kind: 'progress', version: 1,
    progress: {
      version: 1, lines: {}, learned: {}, ingested: [],
      sessions: [{ id: 's1', openingId: 'italian-game', mode: 'guided', scope: { kind: 'all' }, endedAt: now - 1000, durationMs: 60_000, positions: 1, firstTry: 1, mistakes: 0, hints: 0, reveals: 0, roundsCompleted: 1 }],
      cards: {
        c1: {
          openingId: 'italian-game', key, startFen: `${key} 0 1`, history: [], variationIds: ['italian.giuoco-piano.pianissimo'], expectedSan: ['e4'],
          srs: { ease: 2.5, intervalDays: 1, repetitions: 1, lapses: 0, dueAt: now + 86_400_000, lastReviewedAt: now - 1000, lastGrade: 5 },
          stats: { reviews: 1, firstTry: 1, afterRetry: 0, hinted: 0, revealed: 0, wrongAttempts: 0 }, lastOutcome: 'first-try', lastMistakeAt: null,
        },
      },
    },
  }
  await page.goto('/settings')
  const size = page.getByTestId('progress-size')
  const input = page.locator('input[type=file]')
  await input.setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
  await expect(size).toHaveText('1 session and 1 reviewed position.')

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export to a file' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toMatch(/^chess-opening-progress-\d{4}-\d{2}-\d{2}\.json$/)
  const exported = await readFile(await download.path())

  await page.getByRole('button', { name: 'Delete progress' }).click()
  await page.getByRole('group', { name: 'Delete all training progress?' }).getByRole('button', { name: 'Delete progress' }).click()
  await expect(size).toHaveText('No training progress yet.')
  await page.reload()
  await expect(size).toHaveText('No training progress yet.')

  await input.setInputFiles({ name: 'back.json', mimeType: 'application/json', buffer: exported })
  await expect(size).toHaveText('1 session and 1 reviewed position.')
})
