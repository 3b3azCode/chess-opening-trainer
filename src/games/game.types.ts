/** Normalized game model shared by every provider (Chess.com, Lichess, pasted PGN, samples). */
export type GameProvider = 'chesscom' | 'lichess' | 'pgn' | 'sample'
export type GameCategory = 'ultrabullet' | 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily' | 'unknown'
export type GameResult = '1-0' | '0-1' | '1/2-1/2'
export type PlayerOutcome = 'win' | 'loss' | 'draw'

export interface ImportedPlayer {
  readonly username: string
  readonly rating: number | null
}

export interface ImportedGame {
  readonly provider: GameProvider
  /** Stable id inside the provider. */
  readonly id: string
  readonly url: string | null
  readonly white: ImportedPlayer
  readonly black: ImportedPlayer
  readonly result: GameResult
  /** Human readable reason, e.g. "Resignation". null when the provider does not say. */
  readonly termination: string | null
  /** "5+0", "3+2", "1 day/move" ... null when unknown. */
  readonly timeControl: string | null
  readonly category: GameCategory
  /** Completion time (ms since epoch). null for games without a trustworthy timestamp. */
  readonly playedAt: number | null
  readonly rated: boolean | null
  readonly variant: 'standard'
  readonly pgn: string
}

export type GameImportErrorCode =
  | 'invalid-username'
  | 'not-found'
  | 'rate-limited'
  | 'network'
  | 'http'
  | 'invalid-response'
  | 'cancelled'

export class GameImportError extends Error {
  readonly code: GameImportErrorCode
  readonly retryAfterSeconds?: number
  readonly status?: number
  constructor(code: GameImportErrorCode, message: string, extra: { retryAfterSeconds?: number; status?: number } = {}) {
    super(message)
    this.name = 'GameImportError'
    this.code = code
    if (extra.retryAfterSeconds !== undefined) this.retryAfterSeconds = extra.retryAfterSeconds
    if (extra.status !== undefined) this.status = extra.status
  }
}

export interface FetchGamesOptions {
  readonly limit?: number
  readonly signal?: AbortSignal
  readonly fetchImpl?: typeof fetch
}

export interface FetchGamesResult {
  readonly games: readonly ImportedGame[]
  /** Games the provider returned that were skipped (variants, unfinished, no PGN). */
  readonly skipped: number
}

export const DEFAULT_GAME_LIMIT = 40
