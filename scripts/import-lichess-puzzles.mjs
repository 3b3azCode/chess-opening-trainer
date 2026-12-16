#!/usr/bin/env node
/**
 * Builds src/puzzles/data/<opening id>.json from the Lichess puzzle database (CC0): for each
 * opening, a small fixed selection of well-played puzzles that arose from it.
 *
 *   node scripts/import-lichess-puzzles.mjs <path to lichess_db_puzzle.csv.zst> [opening id ...]
 *
 * With opening ids, only those files are written (the others keep their puzzles, so progress
 * saved against their ids stays valid). Without, every opening in OPENINGS is written.
 *
 * The 300 MB file is not downloaded here and is not part of the repository: download it from
 * https://database.lichess.org/#puzzles, run this once, and delete it.
 *
 * Selection (deterministic for a given file): an OpeningTags entry of the opening's family,
 * Popularity >= 85, NbPlays >= 500, RatingDeviation <= 90. Ratings are split into bands of 200
 * from 600 to 2599; each band keeps its PER_BAND most played puzzles (ties by PuzzleId).
 * Every kept puzzle is replayed with chess.js: all moves legal, an even number of moves
 * (the opponent's move first, then the solver's and the replies), the last move by the solver.
 *
 * Output: { source, count, puzzles: [[id, fen, uciMoves, rating, themes, openingTag], ...] }
 * where fen is the position BEFORE the opponent's first move, as in the Lichess file.
 */
import { createReadStream } from 'node:fs'
import { writeFile, mkdir } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { createZstdDecompress } from 'node:zlib'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Chess } from 'chess.js'

const HEADER = 'PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate'
/** Opening id -> Lichess opening family tag. */
const OPENINGS = { 'italian-game': 'Italian_Game', 'caro-kann': 'Caro-Kann_Defense' }
const BAND = 200
const MIN_RATING = 600
const MAX_RATING = 2599
const PER_BAND = 60

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const [input, ...only] = process.argv.slice(2)
if (input === undefined) {
  console.error('Usage: node scripts/import-lichess-puzzles.mjs <lichess_db_puzzle.csv.zst> [opening id ...]')
  process.exit(1)
}
for (const id of only) {
  if (!(id in OPENINGS)) throw new Error(`Unknown opening id ${id}; known: ${Object.keys(OPENINGS).join(', ')}`)
}
const targets = Object.entries(OPENINGS).filter(([id]) => only.length === 0 || only.includes(id))

/** Replays a puzzle; returns null when it is valid, otherwise the reason. */
function check(fen, moves) {
  if (moves.length < 2 || moves.length % 2 !== 0) return `odd or short move list (${moves.length})`
  let chess
  try {
    chess = new Chess(fen)
  } catch (error) {
    return `bad FEN: ${String(error)}`
  }
  for (const uci of moves) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return `bad UCI ${uci}`
    try {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    } catch {
      return `illegal move ${uci}`
    }
  }
  return null
}

/** Opening id -> rating band -> candidates. */
const selected = new Map(targets.map(([id]) => [id, new Map()]))
const tagged = new Map(targets.map(([id]) => [id, 0]))
let rows = 0
const lines = createInterface({ input: createReadStream(input).pipe(createZstdDecompress()), crlfDelay: Infinity })
for await (const line of lines) {
  if (rows++ === 0) {
    if (line.trim() !== HEADER) throw new Error(`Unexpected header: ${line}`)
    continue
  }
  const [id, fen, movesText, rating, deviation, popularity, plays, themes, , openingTags] = line.split(',')
  const tags = (openingTags ?? '').split(' ')
  for (const [openingId, family] of targets) {
    if (!tags.some((name) => name === family || name.startsWith(`${family}_`))) continue
    tagged.set(openingId, tagged.get(openingId) + 1)
    const r = Number(rating)
    if (r < MIN_RATING || r > MAX_RATING) continue
    if (Number(popularity) < 85 || Number(plays) < 500 || Number(deviation) > 90) continue
    // The most specific tag names the line best (e.g. Italian_Game_Two_Knights_Defense).
    const specific = tags.filter((name) => name.startsWith(family)).sort((a, b) => b.length - a.length)[0]
    const band = Math.floor((r - MIN_RATING) / BAND)
    const bands = selected.get(openingId)
    const list = bands.get(band) ?? []
    list.push({ id, fen, moves: movesText.split(' '), rating: r, plays: Number(plays), themes, tag: specific })
    bands.set(band, list)
  }
}

for (const [openingId, family] of targets) {
  const bands = selected.get(openingId)
  const puzzles = []
  let rejected = 0
  for (const band of [...bands.keys()].sort((a, b) => a - b)) {
    const sorted = bands.get(band).sort((a, b) => b.plays - a.plays || a.id.localeCompare(b.id))
    let kept = 0
    for (const p of sorted) {
      if (kept === PER_BAND) break
      const problem = check(p.fen, p.moves)
      if (problem !== null) {
        rejected++
        console.warn(`skip ${p.id}: ${problem}`)
        continue
      }
      puzzles.push([p.id, p.fen, p.moves.join(' '), p.rating, p.themes, p.tag])
      kept++
    }
  }
  puzzles.sort((a, b) => a[3] - b[3] || a[0].localeCompare(b[0]))
  const data = {
    source: {
      name: 'Lichess puzzle database',
      url: 'https://database.lichess.org/#puzzles',
      license: 'CC0-1.0',
      selection: `${family} family, popularity >= 85, plays >= 500, rating deviation <= 90, ${PER_BAND} most played per ${BAND}-point band from ${MIN_RATING} to ${MAX_RATING}`,
    },
    count: puzzles.length,
    puzzles,
  }
  const output = join(root, 'src', 'puzzles', 'data', `${openingId}.json`)
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, `${JSON.stringify(data)}\n`)
  console.log(`${openingId}: ${family} tagged ${tagged.get(openingId)}, kept ${puzzles.length}, rejected ${rejected} -> ${output}`)
}
console.log(`rows ${rows - 1}`)
