#!/usr/bin/env node
/**
 * Engine verification of the opening repertoire (run with Node >= 23, type stripping).
 *
 *   node scripts/verify-engine-claims.mjs [--depth 20] [--audit-depth 14] [--no-audit]
 *
 * 1. CHECKS: for every `engineChecks` entry of every line, analyses the position after the
 *    labelled move with the full-strength single-threaded Stockfish build from the
 *    `stockfish` npm package (NOT the lite build) and records engine, depth, score (White's
 *    perspective), best move and PV.
 * 2. AUDIT: for every White repertoire move (role primary or alternative), compares the
 *    engine score of the repertoire move with the engine's best move in that position and
 *    lists the moves whose loss exceeds the threshold, so a human can review them.
 *
 * Output: src/openings/data/italian-game/engine-checks.json. Nothing in the app runs the
 * engine for these checks; the UI only shows these recorded results with their metadata.
 */
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { Chess } from 'chess.js'
import { buildRepertoireGraph } from '../src/openings/repertoire.graph.ts'
import { italianGame } from '../src/openings/data/italian-game/index.ts'

const require = createRequire(import.meta.url)
const here = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(here, '../src/openings/data/italian-game/engine-checks.json')

const arg = (name, fallback) => {
  const index = process.argv.indexOf(name)
  return index >= 0 ? Number(process.argv[index + 1]) : fallback
}
const CHECK_DEPTH = arg('--depth', 20)
const AUDIT_DEPTH = arg('--audit-depth', 14)
const RUN_AUDIT = !process.argv.includes('--no-audit')
/** Centipawn loss (White's perspective) above which a repertoire move is flagged for review. */
const AUDIT_THRESHOLD = 60

const { graph, issues } = buildRepertoireGraph(italianGame)
if (!graph) {
  for (const issue of issues) console.error(`[${issue.where}] ${issue.message}`)
  process.exit(1)
}

// --- engine ----------------------------------------------------------------
const engineMeta = { name: null, nnue: [], build: 'stockfish npm package, "single" (full NNUE, single-threaded WASM)' }
let waiter = null
const engine = require('stockfish')('single', (line) => {
  if (typeof line !== 'string') return
  if (line.startsWith('id name ')) engineMeta.name = line.slice(8).trim()
  // The default network is announced as the default value of the EvalFile option.
  const nnue = /(?:info string .*?|option name EvalFile(?:Small)? type string default )(nn-[0-9a-f]+\.nnue)/.exec(line)
  if (nnue && !engineMeta.nnue.includes(nnue[1])) engineMeta.nnue.push(nnue[1])
  if (waiter) waiter(line)
})
const send = (command) => engine.processCommand(command)
const until = (predicate) =>
  new Promise((resolveLine) => {
    waiter = (line) => {
      if (predicate(line)) {
        waiter = null
        resolveLine(line)
      }
    }
  })

async function init() {
  const ok = until((line) => line === 'uciok')
  send('uci')
  await ok
  send('setoption name Hash value 64')
  send('setoption name MultiPV value 1')
  const ready = until((line) => line === 'readyok')
  send('isready')
  await ready
}

/** Searches `fen`; returns the score from WHITE's perspective plus the PV (UCI). */
async function analyse(fen, depth, searchMoves) {
  let last = null
  const turn = fen.split(' ')[1]
  const done = new Promise((resolveDone) => {
    waiter = (line) => {
      if (line.startsWith('info ') && line.includes(' pv ') && !line.includes('lowerbound') && !line.includes('upperbound')) {
        last = line
      }
      if (line.startsWith('bestmove')) {
        waiter = null
        resolveDone(line)
      }
    }
  })
  send('ucinewgame')
  send(`position fen ${fen}`)
  send(`go depth ${depth}${searchMoves ? ` searchmoves ${searchMoves}` : ''}`)
  const bestLine = await done
  if (!last) {
    // No legal moves (mate / stalemate) or nothing searched.
    return { depth: 0, scoreCp: null, mate: null, pv: [], bestMove: bestLine.split(' ')[1] ?? null }
  }
  const depthMatch = / depth (\d+)/.exec(last)
  const cp = / score cp (-?\d+)/.exec(last)
  const mate = / score mate (-?\d+)/.exec(last)
  const pv = (/ pv (.+)$/.exec(last)?.[1] ?? '').trim().split(/\s+/)
  const sign = turn === 'w' ? 1 : -1
  return {
    depth: Number(depthMatch?.[1] ?? 0),
    scoreCp: cp ? sign * Number(cp[1]) : null,
    mate: mate ? sign * Number(mate[1]) : null,
    pv,
    bestMove: bestLine.split(' ')[1] ?? null,
  }
}

function pvToSan(fen, pv) {
  const chess = new Chess(fen)
  const san = []
  for (const uci of pv) {
    try {
      san.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san)
    } catch {
      break
    }
  }
  return san
}

/** Comparable White-perspective value: mates dominate centipawns. */
const value = (result) =>
  result.mate !== null ? Math.sign(result.mate) * (100000 - Math.abs(result.mate)) : (result.scoreCp ?? 0)

function terminalResult(fen) {
  const chess = new Chess(fen)
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 'black-mates' : 'white-mates'
  if (chess.isStalemate()) return 'stalemate'
  return null
}

// --- run ---------------------------------------------------------------------
await init()
const startedAt = Date.now()
const checks = []
for (const line of graph.lines.values()) {
  for (const request of line.engineChecks) {
    const ply = line.plies.find((candidate) => candidate.label === request.label)
    if (!ply) throw new Error(`${line.id}: engine check label ${request.label} not found`)
    const fen = ply.fenAfter
    const terminal = terminalResult(fen)
    const result = terminal ? { depth: 0, scoreCp: null, mate: 0, pv: [], bestMove: null } : await analyse(fen, CHECK_DEPTH)
    checks.push({
      lineId: line.id,
      label: request.label,
      claim: request.claim,
      fen,
      key: ply.toKey,
      depth: result.depth,
      perspective: 'white',
      scoreCp: result.scoreCp,
      mate: result.mate,
      terminal,
      bestMove: result.pv[0] ? pvToSan(fen, result.pv.slice(0, 1))[0] ?? null : null,
      pv: pvToSan(fen, result.pv.slice(0, 12)),
    })
    const shown = terminal ?? (result.mate !== null ? `mate ${result.mate}` : `${result.scoreCp} cp`)
    console.log(`check ${line.id} ${request.label}: ${shown} (depth ${result.depth})`)
  }
}

const audit = { depth: AUDIT_DEPTH, thresholdCp: AUDIT_THRESHOLD, examined: 0, flagged: [] }
if (RUN_AUDIT) {
  const seen = new Set()
  for (const edge of graph.edges.values()) {
    if (edge.color !== 'w' || seen.has(edge.id)) continue
    const roles = edge.memberships.filter((m) => m.role === 'primary' || m.role === 'alternative')
    if (roles.length === 0) continue
    seen.add(edge.id)
    const fen = graph.nodes.get(edge.from).fen
    const best = await analyse(fen, AUDIT_DEPTH)
    const played = best.bestMove === edge.uci ? best : await analyse(fen, AUDIT_DEPTH, edge.uci)
    audit.examined += 1
    const loss = value(best) - value(played)
    if (loss > AUDIT_THRESHOLD) {
      const linePly = graph.lines.get(roles[0].lineId).plies.find((p) => p.edgeId === edge.id)
      audit.flagged.push({
        edgeId: edge.id,
        label: linePly?.label ?? edge.san,
        lineIds: [...new Set(roles.map((m) => m.lineId))],
        played: edge.san,
        playedScoreCp: played.scoreCp,
        playedMate: played.mate,
        best: pvToSan(fen, [best.bestMove])[0] ?? best.bestMove,
        bestScoreCp: best.scoreCp,
        bestMate: best.mate,
        lossCp: loss > 50000 ? null : loss,
      })
      console.log(`audit FLAG ${linePly?.label ?? edge.san}: played ${played.scoreCp ?? `M${played.mate}`} best ${best.scoreCp ?? `M${best.mate}`} (${pvToSan(fen, [best.bestMove])[0]})`)
    }
  }
}
engine.terminate?.()

const output = {
  generatedBy: 'scripts/verify-engine-claims.mjs',
  generatedAt: new Date().toISOString(),
  dataVersion: italianGame.dataVersion,
  engine: { ...engineMeta, hashMb: 64, threads: 1 },
  checkDepth: CHECK_DEPTH,
  checks,
  audit,
}
writeFileSync(OUT, `${JSON.stringify(output, null, 2)}\n`)
console.log(`\n${checks.length} checks, audit examined ${audit.examined} moves, flagged ${audit.flagged.length}. ${((Date.now() - startedAt) / 1000).toFixed(1)} s`)
console.log(`Wrote ${OUT}`)
process.exit(0)
