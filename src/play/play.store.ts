/**
 * Play vs Computer: one game at a time against the shared Stockfish worker.
 *
 * - The board is a normal chess store on a LINEAR ChessService (no variations). It is only
 *   interactive on the user's turn (the page passes `boardInteractive`), so the user can never
 *   move the computer's pieces.
 * - The opponent's move is searched through a scheduler client with a priority above
 *   classification and live analysis, then picked by `pickMove` (level = depth + candidate choice).
 * - Every transition is guarded by `gameId`: a stale search result from an abandoned game
 *   (new game, takeback, resign) is dropped.
 */
import { createStore } from 'zustand/vanilla'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import { ChessService, countLegalMoves, parseUci } from '@/chess'
import type { Color } from '@/chess'
import { ENGINE_PRIORITY } from '@/engine'
import type { EngineClient } from '@/engine'
import type { EngineStore } from '@/stores/engine.store'
import { createChessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'
import { engineStore as defaultEngineStore } from '@/stores/engine.store'
import { DEFAULT_PLAY_LEVEL, levelById, pickMove } from './play.levels'
import type { PlayLevelId } from './play.levels'

export type PlayPhase = 'setup' | 'playing' | 'over'
export type PlayOutcome = 'win' | 'loss' | 'draw'
export type PlayEnd = 'checkmate' | 'resign' | 'draw'

export interface PlayConfig {
  readonly level: PlayLevelId
  /** 'random' is resolved when the game starts. */
  readonly color: Color | 'random'
  /** Coach: evaluation bar, move badges and best-move hints. Off = a plain game. */
  readonly coach: boolean
}

export interface PlayResult {
  readonly outcome: PlayOutcome
  readonly end: PlayEnd
}

export interface PlayState {
  readonly phase: PlayPhase
  readonly config: PlayConfig
  /** The user's colour in the running / finished game. */
  readonly userColor: Color
  readonly chess: StoreApi<ChessStore> | null
  readonly thinking: boolean
  readonly result: PlayResult | null
  /** Set when the engine could not produce a move; `retryOpponent` tries again. */
  readonly engineProblem: string | null
}

export interface PlayActions {
  setConfig: (patch: Partial<PlayConfig>) => void
  start: () => void
  /** Takes back the user's last move (and the reply). Returns false when there is nothing to take back. */
  takeBack: () => boolean
  resign: () => void
  /** Back to the setup screen (abandons a running game). */
  newGame: () => void
  retryOpponent: () => void
  /** PGN of the game so far, with real headers (no invented ratings). */
  exportPgn: () => string
}

export type PlayStore = PlayState & PlayActions

export interface PlayDeps {
  readonly engine: StoreApi<EngineStore>
  readonly random?: () => number
  /** Minimum time the opponent "thinks" (ms), so instant replies do not feel robotic. */
  readonly minThinkMs?: number
  readonly now?: () => Date
}

const INITIAL_CONFIG: PlayConfig = { level: DEFAULT_PLAY_LEVEL, color: 'w', coach: false }

export function createPlayStore(deps: PlayDeps): StoreApi<PlayStore> {
  const random = deps.random ?? Math.random
  const minThinkMs = deps.minThinkMs ?? 450
  let service: ChessService | null = null
  let client: EngineClient | null = null
  let unsubscribe: (() => void) | null = null
  let gameId = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  return createStore<PlayStore>()((set, get) => {
    const stopOpponent = (): void => {
      if (timer !== null) clearTimeout(timer)
      timer = null
      unsubscribe?.()
      unsubscribe = null
      client?.cancel()
    }

    const finishIfOver = (): boolean => {
      const chess = get().chess
      if (chess === null) return false
      const { status } = chess.getState().snapshot
      if (!status.isGameOver) return false
      stopOpponent()
      const user = get().userColor
      const outcome: PlayOutcome = status.status === 'checkmate' ? (status.winner === user ? 'win' : 'loss') : 'draw'
      set({ phase: 'over', thinking: false, result: { outcome, end: status.status === 'checkmate' ? 'checkmate' : 'draw' } })
      return true
    }

    const commitOpponent = (uci: string, id: number): void => {
      if (id !== gameId || service === null) return
      const chess = get().chess
      const parsed = parseUci(uci)
      if (chess === null || !parsed.ok) {
        set({ thinking: false, engineProblem: 'The engine returned an unreadable move.' })
        return
      }
      const moved = service.move(parsed.value)
      if (!moved.ok) {
        set({ thinking: false, engineProblem: 'The engine returned an illegal move.' })
        return
      }
      chess.getState().sync()
      set({ thinking: false, engineProblem: null })
      finishIfOver()
    }

    const requestOpponent = (): void => {
      const { chess, phase, userColor, config } = get()
      if (chess === null || phase !== 'playing' || service === null) return
      const snapshot = chess.getState().snapshot
      if (snapshot.status.isGameOver || snapshot.turn === userColor) return
      const id = gameId
      const level = levelById(config.level)
      client ??= deps.engine.getState().client('play', ENGINE_PRIORITY.classify + 1)
      stopOpponent()
      set({ thinking: true, engineProblem: null })
      const startedAt = Date.now()
      const search = client
      unsubscribe = search.subscribe((event) => {
        if (id !== gameId) return
        if (event.type === 'state') {
          if (event.state.status === 'error') {
            unsubscribe?.()
            unsubscribe = null
            set({ thinking: false, engineProblem: event.state.error?.message ?? 'The engine stopped.' })
          }
          return
        }
        if (!event.result.complete) return
        unsubscribe?.()
        unsubscribe = null
        const uci = pickMove(event.result, level, random)
        if (uci === null) {
          set({ thinking: false, engineProblem: 'The engine did not return a move.' })
          return
        }
        const wait = Math.max(0, minThinkMs - (Date.now() - startedAt))
        timer = setTimeout(() => {
          timer = null
          commitOpponent(uci, id)
        }, wait)
      })
      const moves = snapshot.moves.map((move) => move.uci)
      search.analyze({
        position: { startFen: snapshot.startFen, moves, fen: snapshot.fen, legalMoveCount: countLegalMoves(snapshot.fen) },
        limits: level.depth !== undefined ? { depth: level.depth } : { movetime: level.movetimeMs ?? 1000 },
        multiPv: level.multiPv,
        ...(level.limitElo !== undefined ? { limitElo: level.limitElo } : {}),
      })
    }

    /** Watches the board for the user's moves (the board commits them itself). */
    const watchUser = (chess: StoreApi<ChessStore>, id: number): void => {
      let seen = chess.getState().snapshot.moves.length
      chess.subscribe((state) => {
        if (id !== gameId) return
        const count = state.snapshot.moves.length
        if (count === seen) return
        const grew = count > seen
        seen = count
        if (grew && get().phase === 'playing' && !get().thinking && state.snapshot.isLive && !finishIfOver()) requestOpponent()
      })
    }

    return {
      phase: 'setup',
      config: INITIAL_CONFIG,
      userColor: 'w',
      chess: null,
      thinking: false,
      result: null,
      engineProblem: null,

      setConfig: (patch) => set({ config: { ...get().config, ...patch } }),

      start: () => {
        stopOpponent()
        gameId += 1
        const { config } = get()
        const color: Color = config.color === 'random' ? (random() < 0.5 ? 'w' : 'b') : config.color
        service = new ChessService()
        const chess = createChessStore(service)
        chess.getState().setOrientation(color)
        set({ phase: 'playing', userColor: color, chess, thinking: false, result: null, engineProblem: null })
        deps.engine.getState().ensure()
        watchUser(chess, gameId)
        requestOpponent()
      },

      takeBack: () => {
        const { chess, phase, userColor } = get()
        if (chess === null || phase !== 'playing') return false
        const snapshot = chess.getState().snapshot
        const waiting = get().thinking || snapshot.turn !== userColor
        // Opponent to move: only the user's last move is on the board. Otherwise take back the reply too.
        const undos = waiting ? 1 : 2
        const minimum = userColor === 'w' ? undos : undos + 1
        if (snapshot.moves.length < minimum) return false
        stopOpponent()
        gameId += 1
        set({ thinking: false, engineProblem: null })
        for (let i = 0; i < undos; i += 1) chess.getState().undo()
        chess.getState().goToLive()
        watchUser(chess, gameId)
        return true
      },

      resign: () => {
        if (get().phase !== 'playing') return
        stopOpponent()
        gameId += 1
        set({ phase: 'over', thinking: false, result: { outcome: 'loss', end: 'resign' } })
      },

      newGame: () => {
        stopOpponent()
        gameId += 1
        service = null
        set({ phase: 'setup', chess: null, thinking: false, result: null, engineProblem: null })
      },

      retryOpponent: () => {
        if (get().thinking) return
        deps.engine.getState().retry()
        requestOpponent()
      },

      exportPgn: () => {
        const { chess, userColor, config, result } = get()
        if (chess === null) return ''
        const moves = chess.getState().snapshot.moves
        const date = (deps.now?.() ?? new Date()).toISOString().slice(0, 10).replace(/-/g, '.')
        const computer = `Stockfish (${config.level})`
        const white = userColor === 'w' ? 'You' : computer
        const black = userColor === 'b' ? 'You' : computer
        let score = '*'
        if (result !== null) {
          const userWon = result.outcome === 'win'
          score = result.outcome === 'draw' ? '1/2-1/2' : (userWon ? userColor === 'w' : userColor === 'b') ? '1-0' : '0-1'
        }
        const termination = result === null ? null : result.end === 'resign' ? 'Resignation' : result.end === 'checkmate' ? 'Checkmate' : 'Draw'
        const headers = [
          ['Event', 'Play vs Computer'],
          ['Site', 'Chess Opening Trainer'],
          ['Date', date],
          ['White', white],
          ['Black', black],
          ['Result', score],
          ...(termination === null ? [] : [['Termination', termination]]),
        ]
          .map(([key, value]) => `[${key} "${value}"]`)
          .join('\n')
        const text = moves.map((move, index) => (move.color === 'w' ? `${move.moveNumber}. ${move.san}` : index === 0 ? `${move.moveNumber}... ${move.san}` : move.san)).join(' ')
        return `${headers}\n\n${text} ${score}`.trim()
      },
    }
  })
}

export const playStore = createPlayStore({ engine: defaultEngineStore })

export function usePlayStore<T>(selector: (state: PlayStore) => T): T {
  return useStore(playStore, selector)
}
