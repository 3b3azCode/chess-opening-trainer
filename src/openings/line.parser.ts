/**
 * Replays an authored line ("1.e4 e5 2.Nf3 Nc6 3.Bc4") with chess.js and returns every
 * ply with its canonical SAN, UCI, label and FENs. Nothing authored is trusted:
 * - each SAN must be legal AND written exactly as chess.js writes it (checks, captures,
 *   disambiguation, promotion),
 * - move numbers, when present, must match the position ("4." before White's 4th move,
 *   "4..." before Black's 4th move).
 *
 * Node-compatible (package import + type imports only).
 */
import { Chess } from 'chess.js'
import type { Color } from '@/chess'

export interface ParsedPly {
  readonly ply: number
  readonly label: string
  readonly san: string
  readonly uci: string
  readonly color: Color
  readonly fenBefore: string
  readonly fenAfter: string
}

export type ParseResult =
  | { readonly ok: true; readonly plies: readonly ParsedPly[] }
  | { readonly ok: false; readonly error: string; readonly plies: readonly ParsedPly[] }

const NUMBER = /^(\d+)\.(\.\.)?/

export function moveLabel(moveNumber: number, color: Color, san: string): string {
  return color === 'w' ? `${moveNumber}.${san}` : `${moveNumber}...${san}`
}

interface ReplayedMove {
  readonly san: string
  readonly uci: string
  readonly fenAfter: string
}

/**
 * Moves already replayed, by position and authored token; null = illegal. A move's result depends
 * on nothing else, so lines that share their first moves replay (and validate) them only once.
 */
export type ReplayMemo = Map<string, ReplayedMove | null>

export function parseLine(startFen: string, text: string, memo: ReplayMemo = new Map()): ParseResult {
  let chess: Chess
  try {
    chess = new Chess(startFen)
  } catch (error) {
    return { ok: false, error: `Invalid start FEN: ${error instanceof Error ? error.message : String(error)}`, plies: [] }
  }
  const replay = (fen: string, token: string): ReplayedMove | null => {
    const id = `${fen}|${token}`
    const known = memo.get(id)
    if (known !== undefined) return known
    let result: ReplayedMove | null = null
    try {
      // Moves taken from the memo did not advance this board.
      if (chess.fen() !== fen) chess.load(fen)
      const move = chess.move(token)
      result = { san: move.san, uci: move.lan, fenAfter: chess.fen() }
    } catch {
      // Illegal or unreadable: reported by the caller.
    }
    memo.set(id, result)
    return result
  }
  let fen = chess.fen()
  const plies: ParsedPly[] = []
  const tokens = text.trim().split(/\s+/).filter((token) => token.length > 0)
  let expected: { number: number; black: boolean } | null = null

  for (const raw of tokens) {
    let token = raw
    const numberMatch = NUMBER.exec(token)
    if (numberMatch !== null) {
      expected = { number: Number(numberMatch[1]), black: numberMatch[2] !== undefined }
      token = token.slice(numberMatch[0].length)
      if (token.length === 0) continue
    }
    const fields = fen.split(' ')
    const color = fields[1] as Color
    const moveNumber = Number(fields[5])
    if (expected !== null) {
      if (expected.number !== moveNumber || expected.black !== (color === 'b')) {
        return {
          ok: false,
          error: `Move number "${expected.number}${expected.black ? '...' : '.'}" does not match the position before "${token}" (${color === 'w' ? 'White' : 'Black'} to play move ${moveNumber}).`,
          plies,
        }
      }
      expected = null
    }
    const fenBefore = fen
    const move = replay(fen, token)
    if (move === null) {
      return { ok: false, error: `Illegal move "${token}" at ${moveLabel(moveNumber, color, '…')} (FEN ${fenBefore}).`, plies }
    }
    if (move.san !== token) {
      return {
        ok: false,
        error: `SAN "${token}" must be written "${move.san}" at ${moveLabel(moveNumber, color, move.san)}.`,
        plies,
      }
    }
    plies.push({
      ply: plies.length + 1,
      label: moveLabel(moveNumber, color, move.san),
      san: move.san,
      uci: move.uci,
      color,
      fenBefore,
      fenAfter: move.fenAfter,
    })
    fen = move.fenAfter
  }
  return { ok: true, plies }
}
