/**
 * Canonical OPENING position keys.
 *
 * Two positions are the same opening position when they agree on:
 *   1. piece placement,
 *   2. side to move,
 *   3. castling rights,
 *   4. the en passant square, but ONLY when an en passant capture is actually legal.
 * Halfmove and fullmove counters are ignored, so transpositions that reach the same
 * position with a different move count share a key.
 *
 * chess.js 1.4 already omits a non-capturable en passant square from the FENs it
 * produces, but imported FENs may carry one, so legality is checked here explicitly.
 *
 * These keys identify opening positions only. They are NOT engine cache keys (the
 * engine store keys on the start FEN plus the full move history, because repetition
 * and the fifty-move counter can matter to an engine).
 *
 * Node-compatible on purpose (only a package import and type imports), so the data
 * scripts in /scripts reuse exactly this implementation.
 */
import { Chess } from 'chess.js'

export type OpeningPositionKey = string

/** Returns the canonical key, or null when the FEN is not a valid position. */
export function openingPositionKey(fen: string): OpeningPositionKey | null {
  const parts = fen.trim().split(/\s+/)
  if (parts.length < 4) return null
  const [placement, turn, castling, enPassant] = parts as [string, string, string, string]
  if (turn !== 'w' && turn !== 'b') return null
  let ep = '-'
  if (enPassant !== '-') {
    ep = hasLegalEnPassant(fen, enPassant) ? enPassant : '-'
  }
  return `${placement} ${turn} ${canonicalCastling(castling)} ${ep}`
}

/** Like openingPositionKey, but throws on an invalid FEN (for trusted, already-validated FENs). */
export function requireOpeningPositionKey(fen: string): OpeningPositionKey {
  const key = openingPositionKey(fen)
  if (key === null) throw new Error(`Invalid FEN for an opening position key: ${fen}`)
  return key
}

/** The FEN of a key (counters reset to "0 1"), useful to rebuild a board from a key. */
export function keyToFen(key: OpeningPositionKey): string {
  return `${key} 0 1`
}

function canonicalCastling(castling: string): string {
  if (castling === '-' || castling.length === 0) return '-'
  const order = ['K', 'Q', 'k', 'q']
  const kept = order.filter((flag) => castling.includes(flag)).join('')
  return kept.length === 0 ? '-' : kept
}

function hasLegalEnPassant(fen: string, square: string): boolean {
  const full = fen.trim().split(/\s+/).length >= 6 ? fen : `${fen.trim()} 0 1`
  try {
    const chess = new Chess(full)
    return chess.moves({ verbose: true }).some((move) => move.to === square && move.isEnPassant())
  } catch {
    return false
  }
}
