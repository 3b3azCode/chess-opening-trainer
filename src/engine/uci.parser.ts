/**
 * Translates raw UCI output lines into typed messages. Pure functions, no I/O.
 * Unknown or malformed input never throws: it becomes { type: 'unknown' } or a
 * partial `info` with only the fields that parsed cleanly.
 */
import type { ScoreBound, UciInfo, UciMessage, UciOption, UciOptionType, UciScore } from './engine.types'

const UCI_MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/
const OPTION_TYPES: readonly UciOptionType[] = ['check', 'spin', 'combo', 'button', 'string']

/** Strict integer parse: rejects "", "12abc", "1.5". */
function toInt(token: string | undefined): number | undefined {
  if (token === undefined || !/^-?\d+$/.test(token)) return undefined
  const value = Number(token)
  return Number.isSafeInteger(value) ? value : undefined
}

export function isUciMove(token: string): boolean {
  return UCI_MOVE.test(token)
}

export function parseUciLine(raw: string): UciMessage {
  const line = raw.trim()
  if (line === 'uciok') return { type: 'uciok' }
  if (line === 'readyok') return { type: 'readyok' }

  const [keyword] = line.split(/\s+/, 1)
  switch (keyword) {
    case 'id':
      return parseId(line) ?? { type: 'unknown', raw }
    case 'option':
      return parseOption(line) ?? { type: 'unknown', raw }
    case 'info':
      return parseInfo(line)
    case 'bestmove':
      return parseBestMove(line) ?? { type: 'unknown', raw }
    default:
      return { type: 'unknown', raw }
  }
}

function parseId(line: string): UciMessage | null {
  const match = /^id\s+(name|author)\s+(.*)$/.exec(line)
  if (match === null) return null
  const field = match[1] === 'name' ? 'name' : 'author'
  return { type: 'id', field, value: (match[2] ?? '').trim() }
}

function parseOption(line: string): UciMessage | null {
  // option name <name...> type <t> [default <v...>] [min <n>] [max <n>] [var <v...>]*
  const match = /^option\s+name\s+(.+?)\s+type\s+(\S+)(.*)$/.exec(line)
  if (match === null) return null
  const name = match[1]
  const type = match[2] as UciOptionType
  if (name === undefined || !OPTION_TYPES.includes(type)) return null

  const rest = match[3] ?? ''
  const option: { -readonly [K in keyof UciOption]: UciOption[K] } = { name, type }
  const vars: string[] = []
  const parts = rest.split(/\s+(?=(?:default|min|max|var)(?:\s|$))/)
  for (const part of parts) {
    const field = /^\s*(default|min|max|var)(?:\s+(.*))?$/.exec(part)
    if (field === null) continue
    const value = (field[2] ?? '').trim()
    if (field[1] === 'default') option.default = value
    else if (field[1] === 'min') option.min = toInt(value)
    else if (field[1] === 'max') option.max = toInt(value)
    else vars.push(value)
  }
  if (vars.length > 0) option.vars = vars
  return { type: 'option', option }
}

function parseBestMove(line: string): UciMessage | null {
  const tokens = line.split(/\s+/)
  const move = tokens[1]
  if (move === undefined) return null
  if (move === '(none)' || move === '0000') return { type: 'bestmove', move: null, ponder: null }
  if (!isUciMove(move)) return null
  const ponderIndex = tokens.indexOf('ponder')
  const ponder = ponderIndex > 0 ? tokens[ponderIndex + 1] : undefined
  return { type: 'bestmove', move, ponder: ponder !== undefined && isUciMove(ponder) ? ponder : null }
}

const INT_FIELDS = ['depth', 'seldepth', 'multipv', 'nodes', 'nps', 'time', 'hashfull', 'currmovenumber'] as const
type IntField = (typeof INT_FIELDS)[number]

function parseInfo(line: string): UciMessage {
  const tokens = line.split(/\s+/).slice(1)
  if (tokens[0] === 'string') {
    return { type: 'info-string', text: line.replace(/^info\s+string\s?/, '') }
  }

  const info: { -readonly [K in keyof UciInfo]: UciInfo[K] } = {}
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    if (token === undefined) break

    if ((INT_FIELDS as readonly string[]).includes(token)) {
      const value = toInt(tokens[i + 1])
      if (value !== undefined) {
        info[token as IntField] = value
        i += 1
      }
      continue
    }

    switch (token) {
      case 'score': {
        const parsed = parseScore(tokens, i + 1)
        if (parsed !== null) {
          info.score = parsed.score
          i = parsed.next - 1
        }
        break
      }
      case 'currmove': {
        const move = tokens[i + 1]
        if (move !== undefined && isUciMove(move)) {
          info.currmove = move
          i += 1
        }
        break
      }
      case 'pv': {
        // The PV runs to the end of the line; keep only well-formed moves up to the first bad token.
        const pv: string[] = []
        for (let j = i + 1; j < tokens.length; j += 1) {
          const move = tokens[j]
          if (move === undefined || !isUciMove(move)) break
          pv.push(move)
        }
        info.pv = pv
        i = tokens.length
        break
      }
      case 'string':
        // "string" consumes the rest of the line (informational text, never a number).
        i = tokens.length
        break
      default:
        break
    }
  }
  return { type: 'info', info }
}

function parseScore(tokens: readonly string[], start: number): { score: UciScore; next: number } | null {
  const kind = tokens[start]
  const value = toInt(tokens[start + 1])
  if ((kind !== 'cp' && kind !== 'mate') || value === undefined) return null
  let next = start + 2
  let bound: ScoreBound | undefined
  const marker = tokens[next]
  if (marker === 'lowerbound' || marker === 'upperbound') {
    bound = marker === 'lowerbound' ? 'lower' : 'upper'
    next += 1
  }
  const score: UciScore = bound === undefined ? { kind, value } : { kind, value, bound }
  return { score, next }
}
