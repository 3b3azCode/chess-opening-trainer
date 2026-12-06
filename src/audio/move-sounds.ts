import type { GameSnapshot, MoveRecord } from '@/chess'

/** The sounds the board can play. All are synthesized in the browser (no audio assets). */
export type SoundName = 'move' | 'capture' | 'castle' | 'check' | 'game-end'

export const SOUND_NAMES: readonly SoundName[] = ['move', 'capture', 'castle', 'check', 'game-end']

/** Sound for a move that was just played (or stepped forward to). Most important wins. */
export function soundForMove(move: MoveRecord): SoundName {
  if (move.statusAfter.isGameOver) return 'game-end'
  if (move.statusAfter.isCheck) return 'check'
  if (move.isCastle) return 'castle'
  if (move.captured !== undefined) return 'capture'
  return 'move'
}

/**
 * Sound for a change of the displayed position, or null for none.
 * One ply forward along the timeline plays that move's sound; one ply back
 * (navigation or undo) plays the plain move sound. Jumps, restarts and imports are silent.
 */
export function soundForTransition(previous: GameSnapshot, next: GameSnapshot): SoundName | null {
  if (previous === next || previous.fen === next.fen) return null
  const forward = next.lastMove
  if (next.cursor === previous.cursor + 1 && forward !== null && forward.fenBefore === previous.fen) {
    return soundForMove(forward)
  }
  const backward = previous.lastMove
  if (next.cursor === previous.cursor - 1 && backward !== null && backward.fenBefore === next.fen) {
    return 'move'
  }
  return null
}
