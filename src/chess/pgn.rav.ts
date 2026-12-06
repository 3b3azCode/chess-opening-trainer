/**
 * PGN with recursive annotation variations (RAV): tokenizer/parser and writer helpers.
 * Framework-free. Move legality is NOT decided here: ChessService replays every parsed SAN
 * through chess.js and rejects the whole import if any move (in any variation) is illegal.
 *
 * Supported: tag pairs, SAN moves, move numbers, nested (...) variations, {comments} and
 * ;line comments (skipped), $NAG codes and !/? suffixes (skipped), game termination markers.
 * Not supported: multiple games in one string (only the first game is read), comments and NAGs
 * are not preserved on export, and `%` escape lines.
 */
import { fail, ok } from './chess.types'
import type { ChessResult } from './chess.types'

export interface RavMove {
  readonly san: string
  /** Alternative lines that replace THIS move (each starts with its own first move). */
  readonly alternatives: readonly (readonly RavMove[])[]
}

export interface RavGame {
  readonly headers: Readonly<Record<string, string>>
  readonly moves: readonly RavMove[]
  readonly result: string | null
}

const RESULTS: ReadonlySet<string> = new Set(['1-0', '0-1', '1/2-1/2', '*'])

function readHeaders(text: string): { headers: Record<string, string>; rest: string } {
  const headers: Record<string, string> = {}
  let rest = text
  const pattern = /^\s*\[\s*([A-Za-z0-9_]+)\s+"((?:[^"\\]|\\.)*)"\s*\]/
  for (;;) {
    const match = pattern.exec(rest)
    if (match === null) break
    headers[match[1] as string] = (match[2] as string).replace(/\\(["\\])/g, '$1')
    rest = rest.slice(match[0].length)
  }
  return { headers, rest }
}

interface Frame {
  line: { san: string; alternatives: (readonly RavMove[])[] }[]
  /** The move of the enclosing line this variation is attached to. */
  owner: { san: string; alternatives: (readonly RavMove[])[] } | null
}

export function parseRavPgn(pgn: string): ChessResult<RavGame> {
  const { headers, rest } = readHeaders(pgn.replace(/^\uFEFF/, ''))
  const text = rest
  const root: Frame = { line: [], owner: null }
  const stack: Frame[] = [root]
  let result: string | null = null
  let index = 0

  while (index < text.length) {
    const ch = text[index] as string
    if (/\s/.test(ch)) {
      index += 1
      continue
    }
    if (ch === '{') {
      const end = text.indexOf('}', index)
      if (end === -1) return fail('INVALID_PGN', 'Unterminated { comment in PGN.')
      index = end + 1
      continue
    }
    if (ch === ';') {
      const end = text.indexOf('\n', index)
      index = end === -1 ? text.length : end + 1
      continue
    }
    if (ch === '(') {
      const frame = stack[stack.length - 1] as Frame
      const owner = frame.line[frame.line.length - 1]
      if (owner === undefined) return fail('INVALID_PGN', 'A variation must follow a move.')
      stack.push({ line: [], owner })
      index += 1
      continue
    }
    if (ch === ')') {
      if (stack.length === 1) return fail('INVALID_PGN', 'Unbalanced ) in PGN.')
      const frame = stack.pop() as Frame
      if (frame.line.length === 0) return fail('INVALID_PGN', 'Empty variation in PGN.')
      frame.owner?.alternatives.push(frame.line as readonly RavMove[])
      index += 1
      continue
    }
    const tokenMatch = /^[^\s{}();]+/.exec(text.slice(index))
    const token = (tokenMatch?.[0] ?? ch) as string
    index += token.length
    if (token.startsWith('$')) continue
    if (RESULTS.has(token)) {
      if (stack.length === 1) {
        result = token
        break
      }
      continue
    }
    // "12." / "12..." / "12.e4" (number glued to the move)
    const stripped = token.replace(/^\d+\.(\.\.)?/, '')
    if (stripped.length === 0) continue
    if (/^\.+$/.test(stripped)) continue
    const san = stripped.replace(/[!?]+$/, '')
    if (san.length === 0 || san === '--' || san === 'Z0') return fail('INVALID_PGN', `Unsupported move token "${token}".`)
    const frame = stack[stack.length - 1] as Frame
    frame.line.push({ san, alternatives: [] })
  }
  if (stack.length !== 1) return fail('INVALID_PGN', 'Unbalanced ( in PGN.')
  return ok({ headers, moves: root.line as readonly RavMove[], result })
}
