import type { MoveRecord } from '@/chess'

export interface MoveCell {
  readonly san: string
  /** Cursor value after this move (1-based ply index), used for navigation. */
  readonly ply: number
}

export interface MoveRow {
  readonly number: number
  /** null when the game starts with Black to move (shown as "..."). */
  readonly white: MoveCell | null
  readonly black: MoveCell | null
}

/**
 * Groups the move timeline into numbered rows. Numbers come from each record's
 * move number, so custom start positions (e.g. move 23) and Black-first games
 * are numbered correctly.
 */
export function buildMoveRows(moves: readonly MoveRecord[]): MoveRow[] {
  const rows: { number: number; white: MoveCell | null; black: MoveCell | null }[] = []
  moves.forEach((move, index) => {
    const cell: MoveCell = { san: move.san, ply: index + 1 }
    if (move.color === 'w') {
      rows.push({ number: move.moveNumber, white: cell, black: null })
      return
    }
    const last = rows[rows.length - 1]
    if (last !== undefined && last.number === move.moveNumber && last.black === null) {
      last.black = cell
    } else {
      rows.push({ number: move.moveNumber, white: null, black: cell })
    }
  })
  return rows
}

/** Human-readable move label, e.g. "12. Nf3" or "12... Nc6". */
export function moveLabel(move: MoveRecord): string {
  return `${move.moveNumber}${move.color === 'w' ? '.' : '...'} ${move.san}`
}
