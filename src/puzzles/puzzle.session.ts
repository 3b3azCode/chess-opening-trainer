/**
 * One puzzle on a board. The opponent's first move is played after a short pause; each solver
 * move goes through `attempt` (the board's moveHandler): the expected move, or on the last move
 * any move that mates (as Lichess accepts), is played. Any other legal move also lands on the board,
 * is marked wrong and counts as a mistake, and is taken back after a moment. Correct moves are
 * answered by the next opponent move after a pause.
 */
import { Chess } from 'chess.js'
import { createStore } from 'zustand/vanilla'
import type { SoundName } from '@/audio/move-sounds'
import type { StoreApi } from 'zustand/vanilla'
import { ChessService, parseUci, toUci } from '@/chess'
import type { MoveInput, Square } from '@/chess'
import { createChessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'
import type { Puzzle } from './puzzles'

export type PuzzlePhase =
  /** The opponent's move is about to be (or being) played. */
  | 'opponent'
  /** Waiting for the solver's move. */
  | 'solving'
  /** A wrong move is on the board for a moment before it is taken back; the board takes no move. */
  | 'mistake'
  /** Every move found. */
  | 'solved'
  /** The solution was shown after a request. */
  | 'revealed'

export interface PuzzleSessionState {
  readonly puzzle: Puzzle
  readonly phase: PuzzlePhase
  /** Index in puzzle.moves of the next move to play. */
  readonly ply: number
  readonly mistakes: number
  readonly hinted: boolean
  /** The last attempt was wrong (cleared by the next correct move). */
  readonly wrong: boolean
  /** No mistake, no hint, no solution. */
  readonly clean: boolean
  /** Where the wrong move landed, while it is on the board (phase 'mistake'); null otherwise. */
  readonly wrongSquare: Square | null
}

export interface PuzzleSession {
  readonly board: StoreApi<ChessStore>
  readonly state: StoreApi<PuzzleSessionState>
  /** Marks the piece to move (the from-square of the expected move). */
  hint: () => void
  /** Plays the rest of the solution. */
  reveal: () => void
  /**
   * The sound for the board change that just happened, if the puzzle has one: a correct solver move plays the
   * puzzle's "correct" sound instead of the move sound. Undefined keeps the board's own sound. Consumed once.
   */
  takeSoundCue: () => SoundName | undefined
  dispose: () => void
}

export interface PuzzleSessionOptions {
  /** Pause before an opponent move, ms. */
  readonly delayMs?: number
  /** How long a wrong move stays on the board before it is taken back, ms. */
  readonly mistakeMs?: number
  /** Called once when the puzzle ends: clean solve or not. */
  readonly onFinish?: (clean: boolean) => void
}

function uciOf(move: MoveInput): string {
  return toUci(move.from, move.to, move.promotion)
}

/** True when `uci` mates from `fen`. */
function mates(fen: string, uci: string): boolean {
  try {
    const chess = new Chess(fen)
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    return chess.isCheckmate()
  } catch {
    return false
  }
}

export function createPuzzleSession(puzzle: Puzzle, options: PuzzleSessionOptions = {}): PuzzleSession {
  const delayMs = options.delayMs ?? 600
  const mistakeMs = options.mistakeMs ?? 800
  const service = new ChessService()
  const loaded = service.loadFen(puzzle.fen)
  if (!loaded.ok) throw new Error(`Puzzle ${puzzle.id}: ${loaded.error.message}`)
  let timer: ReturnType<typeof setTimeout> | null = null
  let finished = false
  let soundCue: SoundName | undefined

  const state = createStore<PuzzleSessionState>()(() => ({
    puzzle,
    phase: 'opponent',
    ply: 0,
    mistakes: 0,
    hinted: false,
    wrong: false,
    clean: true,
    wrongSquare: null,
  }))

  const finish = (phase: 'solved' | 'revealed'): void => {
    state.setState({ phase })
    if (finished) return
    finished = true
    options.onFinish?.(phase === 'solved' && state.getState().clean)
  }

  const play = (uci: string): boolean => {
    const parsed = parseUci(uci)
    if (!parsed.ok) return false
    // The solver may be looking at an earlier move; a new move always lands on the live position.
    if (!service.getSnapshot().isLive) service.goToLive()
    const result = service.move(parsed.value)
    if (!result.ok) return false
    board.getState().sync()
    return true
  }

  /** Plays the opponent move at `ply` after the pause, then hands over to the solver. */
  const opponentTurn = (): void => {
    state.setState({ phase: 'opponent' })
    timer = setTimeout(() => {
      timer = null
      const { ply } = state.getState()
      const uci = puzzle.moves[ply]
      if (uci === undefined || !play(uci)) return
      state.setState({ ply: ply + 1, phase: 'solving' })
    }, delayMs)
  }

  /** Takes the wrong move off the board and hands the position back to the solver. */
  const takeBack = (): void => {
    timer = null
    if (state.getState().phase !== 'mistake') return
    service.undo()
    board.getState().sync()
    state.setState({ phase: 'solving', wrongSquare: null })
  }

  const attempt = (move: MoveInput): boolean => {
    const current = state.getState()
    if (current.phase !== 'solving') return false
    const expected = puzzle.moves[current.ply]
    if (expected === undefined) return false
    const uci = uciOf(move)
    const last = current.ply === puzzle.moves.length - 1
    const correct = uci === expected || (last && mates(service.getLiveFen(), uci))
    if (!correct) {
      // The wrong move lands (with the "wrong" sound), is marked, then goes back after a moment.
      soundCue = 'puzzle-wrong'
      const landed = play(uci)
      soundCue = undefined
      state.setState({ mistakes: current.mistakes + 1, wrong: true, clean: false })
      if (!landed) return false
      board.getState().clearAnnotations('hint')
      state.setState({ phase: 'mistake', wrongSquare: move.to })
      timer = setTimeout(takeBack, mistakeMs)
      return true
    }
    // Set before the move lands: the board's sound listener runs during play() and takes the cue.
    soundCue = 'puzzle-correct'
    const played = play(uci)
    soundCue = undefined
    if (!played) return false
    board.getState().clearAnnotations('hint')
    const ply = current.ply + 1
    state.setState({ ply, wrong: false })
    if (ply >= puzzle.moves.length) finish('solved')
    else opponentTurn()
    return true
  }

  const board = createChessStore(service, { moveHandler: attempt })
  board.getState().setOrientation(puzzle.solver)
  opponentTurn()

  return {
    board,
    state,
    hint: () => {
      const { phase, ply } = state.getState()
      const expected = puzzle.moves[ply]
      if (phase !== 'solving' || expected === undefined) return
      state.setState({ hinted: true, clean: false })
      board.getState().setAnnotations('hint', [{ kind: 'square', owner: 'hint', square: expected.slice(0, 2) as Square, color: 'orange' }])
    },
    reveal: () => {
      const { phase } = state.getState()
      if (phase === 'solved' || phase === 'revealed') return
      if (timer !== null) clearTimeout(timer)
      timer = null
      if (phase === 'mistake') takeBack()
      board.getState().clearAnnotations('hint')
      state.setState({ clean: false })
      const step = (): void => {
        const { ply } = state.getState()
        const uci = puzzle.moves[ply]
        if (uci === undefined || !play(uci)) {
          finish('revealed')
          return
        }
        state.setState({ ply: ply + 1 })
        timer = setTimeout(step, delayMs)
      }
      state.setState({ phase: 'opponent' })
      step()
    },
    takeSoundCue: () => {
      const cue = soundCue
      soundCue = undefined
      return cue
    },
    dispose: () => {
      if (timer !== null) clearTimeout(timer)
      timer = null
    },
  }
}
