/** The app draws line icons (src/components/openings/icons.ts, IconTile), never emojis. */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

// Pictographs, and the symbols that systems may draw as one (chess pieces, gears, stars).
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]/u

it('has no emojis in the source', () => {
  const root = path.resolve('src')
  const found = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(ts|tsx|css)$/.test(file))
    .flatMap((file) =>
      readFileSync(path.join(root, file), 'utf8')
        .split('\n')
        .flatMap((line, index) => (EMOJI.test(line) ? [`${file}:${index + 1}`] : [])),
    )
  expect(found).toEqual([])
})
