/**
 * Lichess game export API (https://lichess.org/api/games/user/{username}).
 * Verified against the live API with Accept: application/x-ndjson: one JSON game per line,
 * newest first, with id, createdAt/lastMoveAt (ms), status, winner, players.{white,black}
 * ({ user.name, rating }), clock { initial, increment }, speed, variant, rated, and — with
 * pgnInJson=true — the full PGN. Only the documented perfType filter is used to exclude variants.
 */
import { DEFAULT_GAME_LIMIT, GameImportError } from '../game.types'
import type { FetchGamesOptions, FetchGamesResult, GameCategory, GameResult, ImportedGame } from '../game.types'
import { categoryFromClock, formatClock } from '../time-control'

export const LICHESS_USERNAME = /^[A-Za-z0-9_-]{2,30}$/

interface RawLichessPlayer {
  user?: { name?: string }
  rating?: number
  aiLevel?: number
}
interface RawLichessGame {
  id?: string
  rated?: boolean
  variant?: string
  speed?: string
  createdAt?: number
  lastMoveAt?: number
  status?: string
  winner?: 'white' | 'black'
  players?: { white?: RawLichessPlayer; black?: RawLichessPlayer }
  clock?: { initial?: number; increment?: number }
  daysPerTurn?: number
  pgn?: string
}

const TERMINATION: Record<string, string> = {
  mate: 'Checkmate',
  resign: 'Resignation',
  stalemate: 'Stalemate',
  timeout: 'Time out',
  outoftime: 'Time out',
  draw: 'Draw',
  cheat: 'Rule violation',
  variantEnd: 'Variant end',
  unknownFinish: 'Unknown',
}
const UNFINISHED: ReadonlySet<string> = new Set(['created', 'started', 'aborted', 'noStart'])
const SPEED: Record<string, GameCategory> = {
  ultraBullet: 'ultrabullet',
  bullet: 'bullet',
  blitz: 'blitz',
  rapid: 'rapid',
  classical: 'classical',
  correspondence: 'daily',
}

function playerName(player: RawLichessPlayer | undefined): string | null {
  if (player?.user?.name !== undefined) return player.user.name
  if (player?.aiLevel !== undefined) return `Stockfish level ${player.aiLevel}`
  return null
}

export function normalizeLichessGame(raw: RawLichessGame): ImportedGame | null {
  if (raw.variant !== 'standard' || raw.status === undefined || UNFINISHED.has(raw.status)) return null
  if (raw.id === undefined || raw.pgn === undefined || raw.pgn.trim() === '') return null
  const white = playerName(raw.players?.white)
  const black = playerName(raw.players?.black)
  if (white === null || black === null) return null
  const result: GameResult = raw.winner === 'white' ? '1-0' : raw.winner === 'black' ? '0-1' : '1/2-1/2'
  const clock = raw.clock
  const hasClock = clock?.initial !== undefined && clock.increment !== undefined
  return {
    provider: 'lichess',
    id: raw.id,
    url: `https://lichess.org/${raw.id}`,
    white: { username: white, rating: raw.players?.white?.rating ?? null },
    black: { username: black, rating: raw.players?.black?.rating ?? null },
    result,
    termination: TERMINATION[raw.status] ?? null,
    timeControl: hasClock
      ? formatClock(clock.initial as number, clock.increment as number)
      : raw.daysPerTurn !== undefined
        ? `${raw.daysPerTurn} day${raw.daysPerTurn === 1 ? '' : 's'}/move`
        : null,
    category: SPEED[raw.speed ?? ''] ?? (hasClock ? categoryFromClock(clock.initial as number, clock.increment as number) : 'unknown'),
    playedAt: raw.lastMoveAt ?? raw.createdAt ?? null,
    rated: raw.rated ?? null,
    variant: 'standard',
    pgn: raw.pgn,
  }
}

/** Parses an NDJSON body into games (skips blank lines; invalid lines are counted as skipped). */
export function parseLichessNdjson(text: string): { games: ImportedGame[]; skipped: number } {
  const games: ImportedGame[] = []
  let skipped = 0
  const seen = new Set<string>()
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    let raw: RawLichessGame
    try {
      raw = JSON.parse(line) as RawLichessGame
    } catch {
      skipped += 1
      continue
    }
    const game = normalizeLichessGame(raw)
    if (game === null || seen.has(game.id)) {
      skipped += 1
      continue
    }
    seen.add(game.id)
    games.push(game)
  }
  return { games, skipped }
}

export async function fetchLichessGames(username: string, options: FetchGamesOptions = {}): Promise<FetchGamesResult> {
  const name = username.trim()
  if (!LICHESS_USERNAME.test(name)) {
    throw new GameImportError('invalid-username', 'Lichess usernames have 2–30 letters, digits, "_" or "-".')
  }
  const limit = options.limit ?? DEFAULT_GAME_LIMIT
  const fetchImpl = options.fetchImpl ?? fetch
  const params = new URLSearchParams({
    max: String(limit),
    finished: 'true',
    pgnInJson: 'true',
    moves: 'true',
    clocks: 'false',
    evals: 'false',
    opening: 'false',
    // Standard chess only: excludes variants such as chess960, crazyhouse, atomic.
    perfType: 'ultraBullet,bullet,blitz,rapid,classical,correspondence',
  })
  let response: Response
  try {
    response = await fetchImpl(`https://lichess.org/api/games/user/${encodeURIComponent(name)}?${params}`, {
      signal: options.signal,
      headers: { Accept: 'application/x-ndjson' },
    })
  } catch (error) {
    if (options.signal?.aborted === true || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new GameImportError('cancelled', 'The request was cancelled.')
    }
    throw new GameImportError('network', 'Could not reach Lichess. Check your connection and try again.')
  }
  if (response.status === 404) throw new GameImportError('not-found', 'Lichess has no player with that username.', { status: 404 })
  if (response.status === 429) {
    // Lichess asks clients to wait a full minute after a 429.
    throw new GameImportError('rate-limited', 'Lichess is rate limiting requests. Wait a minute and try again.', {
      status: 429,
      retryAfterSeconds: 60,
    })
  }
  if (!response.ok) throw new GameImportError('http', `Lichess answered with HTTP ${response.status}.`, { status: response.status })
  let text: string
  try {
    text = await response.text()
  } catch (error) {
    if (options.signal?.aborted === true) throw new GameImportError('cancelled', 'The request was cancelled.')
    throw new GameImportError('network', `The Lichess response was interrupted: ${error instanceof Error ? error.message : 'unknown error'}`)
  }
  const { games, skipped } = parseLichessNdjson(text)
  games.sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0))
  return { games: games.slice(0, limit), skipped }
}
