#!/usr/bin/env node
/**
 * Regenerates src/openings/classification/lichess-openings.json from the lichess-org
 * chess-openings dataset (CC0-1.0) at a PINNED commit.
 *
 *   node scripts/import-lichess-openings.mjs            # download a.tsv..e.tsv from GitHub
 *   node scripts/import-lichess-openings.mjs <dir>      # or read them from a local folder
 *
 * Each row (eco, name, pgn) is replayed with chess.js; the canonical opening position key
 * comes from src/openings/position-key.ts (the same code the app uses).
 * Output: { source, entries: [[key, eco, name, uciMoves], ...] }, sorted by key.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Chess } from 'chess.js'
import { openingPositionKey } from '../src/openings/position-key.ts'

const COMMIT = '48a8c0e733facfdc9a3723fe882e51ec28014074'
const FILES = ['a.tsv', 'b.tsv', 'c.tsv', 'd.tsv', 'e.tsv']
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = join(root, 'src', 'openings', 'classification', 'lichess-openings.json')
const localDir = process.argv[2]

async function load(file) {
  if (localDir !== undefined) return readFile(join(localDir, file), 'utf8')
  const url = `https://raw.githubusercontent.com/lichess-org/chess-openings/${COMMIT}/${file}`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return response.text()
}

const entries = new Map()
let rows = 0
let duplicates = 0
for (const file of FILES) {
  const text = await load(file)
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0)
  if (lines[0] !== 'eco\tname\tpgn') throw new Error(`${file}: unexpected header "${lines[0]}"`)
  for (const line of lines.slice(1)) {
    const [eco, name, pgn] = line.split('\t')
    if (!eco || !name || !pgn) throw new Error(`${file}: malformed row "${line}"`)
    const chess = new Chess()
    const sans = pgn.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/)
    const uci = []
    for (const san of sans) {
      const move = chess.move(san)
      uci.push(move.lan)
    }
    const key = openingPositionKey(chess.fen())
    if (key === null) throw new Error(`${file}: invalid position for "${name}"`)
    rows += 1
    if (entries.has(key)) {
      duplicates += 1
      continue
    }
    entries.set(key, [key, eco, name, uci.join(' ')])
  }
}

const sorted = [...entries.values()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
const payload = {
  source: {
    dataset: 'lichess-org/chess-openings',
    url: 'https://github.com/lichess-org/chess-openings',
    commit: COMMIT,
    license: 'CC0-1.0',
    files: FILES,
  },
  entries: sorted,
}
await writeFile(output, `${JSON.stringify(payload)}\n`)
console.log(`Rows: ${rows}, unique positions: ${sorted.length}, duplicate positions skipped: ${duplicates}`)
console.log(`Wrote ${output}`)
