/**
 * Chess.com Published Data API (https://api.chess.com/pub, public, no authentication).
 * Verified against the live API: GET /player/{u}/games/archives lists monthly archive URLs
 * (oldest first); GET /player/{u}/games/{YYYY}/{MM} returns { games: [...] } (oldest first).
 * Each game has url, pgn, time_control, end_time (epoch seconds), rated, time_class, rules,
 * white/black { username, rating, result }. Chess.com's own `accuracies` are NOT used.
 * Months are requested sequentially, newest first, until the limit is reached.
 */
import { GameImportError, DEFAULT_GAME_LIMIT } from '../game.types'
import type { FetchGamesOptions, FetchGamesResult, GameCategory, GameResult, ImportedGame } from '../game.types'
import { formatChessComTimeControl } from '../time-control'

const API = 'https://api.chess.com/pub'
export const CHESSCOM_USERNAME = /^[A-Za-z0-9_-]{3,25}$/

interface RawPlayer {
  username?: string
  rating?: number
  result?: string
}
interface RawGame {
  url?: string
  pgn?: string
  time_control?: string
  end_time?: number
  rated?: boolean
  time_class?: string
  rules?: string
  white?: RawPlayer
  black?: RawPlayer
}

const TERMINATION: Record<string, string> = {
  checkmated: 'Checkmate',
  resigned: 'Resignation',
  timeout: 'Time out',
  abandoned: 'Abandoned',
  agreed: 'Agreement',
  repetition: 'Repetition',
  stalemate: 'Stalemate',
  insufficient: 'Insufficient material',
  timevsinsufficient: 'Time vs insufficient material',
  '50move': '50-move rule',
}

const CATEGORY: Record<string, GameCategory> = { bullet: 'bullet', blitz: 'blitz', rapid: 'rapid', daily: 'daily' }

function resultOf(game: RawGame): GameResult | null {
  if (game.white?.result === 'win') return '1-0'
  if (game.black?.result === 'win') return '0-1'
  if (game.white?.result === undefined || game.black?.result === undefined) return null
  return '1/2-1/2'
}

/** Normalizes one raw game; null when it is not a completed standard game with a PGN. */
export function normalizeChessComGame(raw: RawGame): ImportedGame | null {
  if (raw.rules !== 'chess') return null
  const result = resultOf(raw)
  const white = raw.white?.username
  const black = raw.black?.username
  if (result === null || white === undefined || black === undefined) return null
  if (raw.pgn === undefined || raw.pgn.trim() === '' || raw.end_time === undefined) return null
  const reasonCode = result === '1-0' ? raw.black?.result : result === '0-1' ? raw.white?.result : raw.white?.result
  const id = raw.url?.split('/').pop() ?? ''
  if (id === '') return null
  return {
    provider: 'chesscom',
    id,
    url: raw.url ?? null,
    white: { username: white, rating: raw.white?.rating ?? null },
    black: { username: black, rating: raw.black?.rating ?? null },
    result,
    termination: reasonCode === undefined ? null : (TERMINATION[reasonCode] ?? null),
    timeControl: formatChessComTimeControl(raw.time_control),
    category: CATEGORY[raw.time_class ?? ''] ?? 'unknown',
    playedAt: raw.end_time * 1000,
    rated: raw.rated ?? null,
    variant: 'standard',
    pgn: raw.pgn,
  }
}

async function getJson(url: string, fetchImpl: typeof fetch, signal: AbortSignal | undefined): Promise<unknown> {
  let response: Response
  try {
    response = await fetchImpl(url, { signal, headers: { Accept: 'application/json' } })
  } catch (error) {
    if (signal?.aborted === true || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new GameImportError('cancelled', 'The request was cancelled.')
    }
    throw new GameImportError('network', 'Could not reach Chess.com. Check your connection and try again.')
  }
  if (response.status === 404) throw new GameImportError('not-found', 'Chess.com has no player with that username.', { status: 404 })
  if (response.status === 429) {
    const retry = Number(response.headers.get('retry-after') ?? '')
    throw new GameImportError('rate-limited', 'Chess.com is rate limiting requests. Wait a moment and try again.', {
      status: 429,
      ...(Number.isFinite(retry) && retry > 0 ? { retryAfterSeconds: retry } : {}),
    })
  }
  if (!response.ok) throw new GameImportError('http', `Chess.com answered with HTTP ${response.status}.`, { status: response.status })
  try {
    return await response.json()
  } catch {
    throw new GameImportError('invalid-response', 'Chess.com returned data that could not be read.')
  }
}

export async function fetchChessComGames(username: string, options: FetchGamesOptions = {}): Promise<FetchGamesResult> {
  const name = username.trim()
  if (!CHESSCOM_USERNAME.test(name)) {
    throw new GameImportError('invalid-username', 'Chess.com usernames have 3–25 letters, digits, "_" or "-".')
  }
  const limit = options.limit ?? DEFAULT_GAME_LIMIT
  const fetchImpl = options.fetchImpl ?? fetch
  const base = `${API}/player/${encodeURIComponent(name.toLowerCase())}/games`
  const archives = (await getJson(`${base}/archives`, fetchImpl, options.signal)) as { archives?: unknown }
  if (!Array.isArray(archives.archives) || !archives.archives.every((item) => typeof item === 'string')) {
    throw new GameImportError('invalid-response', 'Chess.com returned an unexpected archive list.')
  }
  const urls = [...(archives.archives as string[])].reverse() // newest month first
  const games = new Map<string, ImportedGame>()
  let skipped = 0
  for (const url of urls) {
    if (games.size >= limit) break
    // Only follow the documented archive host: never an arbitrary URL from a response.
    if (!url.startsWith(`${API}/player/`)) continue
    const month = (await getJson(url, fetchImpl, options.signal)) as { games?: unknown }
    if (!Array.isArray(month.games)) throw new GameImportError('invalid-response', 'Chess.com returned an unexpected month archive.')
    const normalized: ImportedGame[] = []
    for (const raw of month.games as RawGame[]) {
      const game = normalizeChessComGame(raw)
      if (game === null) skipped += 1
      else normalized.push(game)
    }
    normalized.sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0))
    for (const game of normalized) if (!games.has(game.id)) games.set(game.id, game)
  }
  const sorted = [...games.values()].sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0)).slice(0, limit)
  return { games: sorted, skipped }
}
