import { ChessService } from '@/chess'
import { fetchChessComGames } from './providers/chesscom.provider'
import { fetchLichessGames } from './providers/lichess.provider'
import { GameImportError } from './game.types'
import type { FetchGamesOptions, FetchGamesResult, GameResult, ImportedGame, PlayerOutcome } from './game.types'

export type RemoteProvider = 'chesscom' | 'lichess'

/** One entry point for every provider. Adapters stay independent of each other. */
export function fetchRecentGames(provider: RemoteProvider, username: string, options: FetchGamesOptions = {}): Promise<FetchGamesResult> {
  return provider === 'chesscom' ? fetchChessComGames(username, options) : fetchLichessGames(username, options)
}

/** Which side the searched player had: 'w', 'b' or null when the name is in neither slot. */
export function sideOf(game: ImportedGame, username: string): 'w' | 'b' | null {
  const name = username.trim().toLowerCase()
  if (game.white.username.toLowerCase() === name) return 'w'
  if (game.black.username.toLowerCase() === name) return 'b'
  return null
}

export function outcomeFor(game: ImportedGame, username: string): PlayerOutcome | null {
  const side = sideOf(game, username)
  if (side === null) return null
  if (game.result === '1/2-1/2') return 'draw'
  return (game.result === '1-0') === (side === 'w') ? 'win' : 'loss'
}

export interface GameFilter {
  readonly outcome: 'all' | PlayerOutcome
  readonly category: 'all' | ImportedGame['category']
}

export function filterGames(games: readonly ImportedGame[], username: string, filter: GameFilter): ImportedGame[] {
  return games.filter((game) => {
    if (filter.category !== 'all' && game.category !== filter.category) return false
    return filter.outcome === 'all' || outcomeFor(game, username) === filter.outcome
  })
}

/** The most recent game (by completion time); null for an empty list. */
export function latestGame(games: readonly ImportedGame[]): ImportedGame | null {
  let best: ImportedGame | null = null
  for (const game of games) if (best === null || (game.playedAt ?? 0) > (best.playedAt ?? 0)) best = game
  return best
}

/** Checks that a PGN is a legal game by replaying it. Returns the move count or an error message. */
export function validatePgn(pgn: string): { ok: true; plies: number } | { ok: false; message: string } {
  const service = new ChessService()
  const result = service.loadPgn(pgn)
  if (!result.ok) return { ok: false, message: result.error.message }
  const plies = result.value.moves.length
  if (plies === 0) return { ok: false, message: 'The PGN has no moves.' }
  return { ok: true, plies }
}

const RESULTS: ReadonlySet<string> = new Set(['1-0', '0-1', '1/2-1/2'])

/** Builds a game from a pasted/uploaded PGN using only what its tags actually say. */
export function gameFromPgn(pgn: string, provider: 'pgn' | 'sample' = 'pgn', id?: string): ImportedGame {
  const checked = validatePgn(pgn)
  if (!checked.ok) throw new GameImportError('invalid-response', checked.message)
  const service = new ChessService()
  service.loadPgn(pgn)
  const headers = service.getSnapshot().headers
  const elo = (value: string | undefined): number | null => {
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  }
  const result = (RESULTS.has(headers.Result ?? '') ? headers.Result : '1/2-1/2') as GameResult
  const text = pgn.trim()
  return {
    provider,
    id: id ?? `pgn-${hash(text)}`,
    url: headers.Site?.startsWith('http') === true ? headers.Site : null,
    white: { username: headers.White ?? 'White', rating: elo(headers.WhiteElo) },
    black: { username: headers.Black ?? 'Black', rating: elo(headers.BlackElo) },
    result,
    termination: headers.Termination ?? null,
    timeControl: headers.TimeControl ?? null,
    category: 'unknown',
    playedAt: parsePgnDate(headers.UTCDate ?? headers.Date, headers.UTCTime),
    rated: null,
    variant: 'standard',
    pgn: text,
  }
}

function parsePgnDate(date: string | undefined, time: string | undefined): number | null {
  if (date === undefined || !/^\d{4}\.\d{2}\.\d{2}$/.test(date)) return null
  const stamp = Date.parse(`${date.replaceAll('.', '-')}T${/^\d{2}:\d{2}:\d{2}$/.test(time ?? '') ? time : '00:00:00'}Z`)
  return Number.isNaN(stamp) ? null : stamp
}

/** Small stable non-cryptographic hash (FNV-1a) for ids and cache identity. */
export function hash(text: string): string {
  let h = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    h ^= text.charCodeAt(index)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}
