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

export function parseLine(startFen: string, text: string): ParseResult {
  let chess: Chess
  try {
    chess = new Chess(startFen)
  } catch (error) {
    return { ok: false, error: `Invalid start FEN: ${error instanceof Error ? error.message : String(error)}`, plies: [] }
  }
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
    const color = chess.turn() as Color
    const moveNumber = chess.moveNumber()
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
    const fenBefore = chess.fen()
    let move
    try {
      move = chess.move(token)
    } catch {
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
      uci: move.lan,
      color,
      fenBefore,
      fenAfter: chess.fen(),
    })
  }
  return { ok: true, plies }
}
