import { describe, expect, it, vi } from 'vitest'
import { fetchRecentGames, filterGames, gameFromPgn, latestGame, outcomeFor, validatePgn } from '@/games/game-import.service'
import { GameImportError } from '@/games/game.types'
import { normalizeChessComGame } from '@/games/providers/chesscom.provider'
import { normalizeLichessGame, parseLichessNdjson } from '@/games/providers/lichess.provider'
import { SAMPLE_GAME_PGN } from '@/games/sample-game'

const PGN = '[Event "x"]\n\n1. e4 e5 2. Nf3 Nc6 *'

function cc(overrides: Record<string, unknown> = {}) {
  return {
    url: 'https://www.chess.com/game/live/100',
    pgn: PGN,
    time_control: '300',
    end_time: 1000,
    rated: true,
    time_class: 'blitz',
    rules: 'chess',
    white: { username: 'Alice', rating: 450, result: 'win' },
    black: { username: 'Bob', rating: 460, result: 'resigned' },
    ...overrides,
  }
}

function lichessGame(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    rated: true,
    variant: 'standard',
    speed: 'blitz',
    createdAt: 1000,
    lastMoveAt: 2000,
    status: 'mate',
    winner: 'white',
    players: { white: { user: { name: 'Alice' }, rating: 1500 }, black: { user: { name: 'Bob' }, rating: 1600 } },
    clock: { initial: 180, increment: 2 },
    pgn: PGN,
    ...overrides,
  } as never
}

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' }, ...init })

describe('Chess.com normalization', () => {
  it('maps a verified-shape game', () => {
    const game = normalizeChessComGame(cc())
    expect(game).toMatchObject({
      provider: 'chesscom',
      id: '100',
      result: '1-0',
      termination: 'Resignation',
      timeControl: '5+0',
      category: 'blitz',
      playedAt: 1_000_000,
      white: { username: 'Alice', rating: 450 },
    })
  })

  it('derives result and termination for black wins, draws and time-outs', () => {
    expect(normalizeChessComGame(cc({ white: { username: 'A', rating: 1, result: 'checkmated' }, black: { username: 'B', rating: 1, result: 'win' } }))).toMatchObject({ result: '0-1', termination: 'Checkmate' })
    expect(normalizeChessComGame(cc({ white: { username: 'A', rating: 1, result: 'agreed' }, black: { username: 'B', rating: 1, result: 'agreed' } }))).toMatchObject({ result: '1/2-1/2', termination: 'Agreement' })
    expect(normalizeChessComGame(cc({ white: { username: 'A', rating: 1, result: 'timeout' }, black: { username: 'B', rating: 1, result: 'win' } }))).toMatchObject({ termination: 'Time out' })
  })

  it('skips unsupported variants, missing fields and empty PGN', () => {
    expect(normalizeChessComGame(cc({ rules: 'chess960' }))).toBeNull()
    expect(normalizeChessComGame(cc({ pgn: '' }))).toBeNull()
    expect(normalizeChessComGame(cc({ end_time: undefined }))).toBeNull()
    expect(normalizeChessComGame(cc({ white: { username: 'A' } }))).toBeNull()
  })

  it('formats daily and increment time controls', () => {
    expect(normalizeChessComGame(cc({ time_control: '1/86400', time_class: 'daily' }))).toMatchObject({ timeControl: '1 day/move', category: 'daily' })
    expect(normalizeChessComGame(cc({ time_control: '180+2' }))?.timeControl).toBe('3+2')
  })
})

describe('Chess.com fetching', () => {
  it('fetches months sequentially, newest first, and stops at the limit', async () => {
    const calls: string[] = []
    const base = 'https://api.chess.com/pub/player/alice/games'
    const fetchImpl = vi.fn(async (url: string) => {
      calls.push(url)
      if (url.endsWith('/archives')) return json({ archives: [`${base}/2026/01`, `${base}/2026/02`, `${base}/2026/03`] })
      const month = Number(url.slice(-2))
      return json({
        games: [1, 2, 3].map((n) => cc({ url: `https://www.chess.com/game/live/${month}${n}`, end_time: month * 1000 + n })),
      })
    }) as unknown as typeof fetch
    const { games } = await fetchRecentGames('chesscom', 'Alice', { limit: 4, fetchImpl })
    expect(calls).toEqual([`${base}/archives`, `${base}/2026/03`, `${base}/2026/02`])
    expect(games).toHaveLength(4)
    expect(games.map((g) => g.id)).toEqual(['33', '32', '31', '23'])
    expect(games.map((g) => g.playedAt)).toEqual([...games.map((g) => g.playedAt)].sort((a, b) => (b ?? 0) - (a ?? 0)))
  })

  it('returns the actual number when fewer games exist, and removes duplicates', async () => {
    const base = 'https://api.chess.com/pub/player/alice/games'
    const fetchImpl = vi.fn(async (url: string) =>
      url.endsWith('/archives') ? json({ archives: [`${base}/2026/01`] }) : json({ games: [cc(), cc(), cc({ rules: 'bughouse' })] }),
    ) as unknown as typeof fetch
    const result = await fetchRecentGames('chesscom', 'Alice', { fetchImpl })
    expect(result.games).toHaveLength(1)
    expect(result.skipped).toBe(1)
  })

  it('handles an empty history', async () => {
    const fetchImpl = vi.fn(async () => json({ archives: [] })) as unknown as typeof fetch
    expect((await fetchRecentGames('chesscom', 'Alice', { fetchImpl })).games).toEqual([])
  })

  it.each([
    [404, 'not-found'],
    [429, 'rate-limited'],
    [500, 'http'],
  ])('maps HTTP %i to %s', async (status, code) => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status, headers: status === 429 ? { 'retry-after': '30' } : {} })) as unknown as typeof fetch
    const error = await fetchRecentGames('chesscom', 'Alice', { fetchImpl }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(GameImportError)
    expect((error as GameImportError).code).toBe(code)
    if (status === 429) expect((error as GameImportError).retryAfterSeconds).toBe(30)
  })

  it('rejects invalid usernames without any request and reports network failures and cancellation', async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch
    await expect(fetchRecentGames('chesscom', 'a b', { fetchImpl })).rejects.toMatchObject({ code: 'invalid-username' })
    expect(fetchImpl).not.toHaveBeenCalled()
    const failing = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    await expect(fetchRecentGames('chesscom', 'Alice', { fetchImpl: failing })).rejects.toMatchObject({ code: 'network' })
    const controller = new AbortController()
    controller.abort()
    const aborting = vi.fn(async () => {
      throw new DOMException('aborted', 'AbortError')
    }) as unknown as typeof fetch
    await expect(fetchRecentGames('chesscom', 'Alice', { fetchImpl: aborting, signal: controller.signal })).rejects.toMatchObject({ code: 'cancelled' })
  })

  it('rejects malformed archive responses and never follows foreign URLs', async () => {
    const bad = vi.fn(async () => json({ archives: 'nope' })) as unknown as typeof fetch
    await expect(fetchRecentGames('chesscom', 'Alice', { fetchImpl: bad })).rejects.toMatchObject({ code: 'invalid-response' })
    const calls: string[] = []
    const foreign = vi.fn(async (url: string) => {
      calls.push(url)
      return json({ archives: ['https://evil.example/steal'] })
    }) as unknown as typeof fetch
    await fetchRecentGames('chesscom', 'Alice', { fetchImpl: foreign })
    expect(calls).toHaveLength(1)
  })
})

describe('Lichess', () => {
  it('normalizes a game from the verified schema', () => {
    expect(normalizeLichessGame(lichessGame('abc'))).toMatchObject({
      provider: 'lichess',
      id: 'abc',
      url: 'https://lichess.org/abc',
      result: '1-0',
      termination: 'Checkmate',
      timeControl: '3+2',
      category: 'blitz',
      playedAt: 2000,
      black: { username: 'Bob', rating: 1600 },
    })
  })

  it('skips variants, unfinished games and games without a PGN', () => {
    expect(normalizeLichessGame(lichessGame('a', { variant: 'crazyhouse' }))).toBeNull()
    expect(normalizeLichessGame(lichessGame('b', { status: 'started' }))).toBeNull()
    expect(normalizeLichessGame(lichessGame('c', { status: 'aborted' }))).toBeNull()
    expect(normalizeLichessGame(lichessGame('d', { pgn: undefined }))).toBeNull()
  })

  it('treats a missing winner as a draw', () => {
    expect(normalizeLichessGame(lichessGame('e', { winner: undefined, status: 'draw' }))).toMatchObject({ result: '1/2-1/2', termination: 'Draw' })
  })

  it('parses NDJSON, tolerates corrupt lines and duplicates, and sorts newest first', async () => {
    const body = [
      JSON.stringify(lichessGame('old', { lastMoveAt: 1 })),
      '{not json',
      JSON.stringify(lichessGame('new', { lastMoveAt: 9 })),
      JSON.stringify(lichessGame('new', { lastMoveAt: 9 })),
      '',
    ].join('\n')
    expect(parseLichessNdjson(body).skipped).toBe(2)
    const fetchImpl = vi.fn(async (url: string) => {
      expect(url).toContain('/api/games/user/Alice?')
      expect(url).toContain('max=40')
      expect(url).toContain('perfType=')
      return new Response(body, { status: 200 })
    }) as unknown as typeof fetch
    const { games } = await fetchRecentGames('lichess', 'Alice', { fetchImpl })
    expect(games.map((g) => g.id)).toEqual(['new', 'old'])
  })

  it('maps 404 and 429 (with a one-minute wait) to typed errors', async () => {
    const notFound = vi.fn(async () => new Response('{}', { status: 404 })) as unknown as typeof fetch
    await expect(fetchRecentGames('lichess', 'Alice', { fetchImpl: notFound })).rejects.toMatchObject({ code: 'not-found' })
    const limited = vi.fn(async () => new Response('', { status: 429 })) as unknown as typeof fetch
    await expect(fetchRecentGames('lichess', 'Alice', { fetchImpl: limited })).rejects.toMatchObject({ code: 'rate-limited', retryAfterSeconds: 60 })
  })
})

describe('filters, perspective and PGN validation', () => {
  const alice = normalizeChessComGame(cc())!
  const loss = normalizeChessComGame(cc({ url: 'https://www.chess.com/game/live/101', end_time: 2000, white: { username: 'Alice', rating: 1, result: 'resigned' }, black: { username: 'Bob', rating: 1, result: 'win' } }))!
  const draw = normalizeChessComGame(cc({ url: 'https://www.chess.com/game/live/102', end_time: 500, time_class: 'rapid', white: { username: 'Bob', rating: 1, result: 'agreed' }, black: { username: 'alice', rating: 1, result: 'agreed' } }))!

  it('computes the outcome from the searched player view (any case, either colour)', () => {
    expect(outcomeFor(alice, 'ALICE')).toBe('win')
    expect(outcomeFor(loss, 'alice')).toBe('loss')
    expect(outcomeFor(draw, 'Alice')).toBe('draw')
    expect(outcomeFor(alice, 'Carol')).toBeNull()
  })

  it('filters by outcome and category and finds the latest game', () => {
    const all = [alice, loss, draw]
    expect(filterGames(all, 'Alice', { outcome: 'win', category: 'all' })).toEqual([alice])
    expect(filterGames(all, 'Alice', { outcome: 'all', category: 'rapid' })).toEqual([draw])
    expect(filterGames(all, 'Alice', { outcome: 'loss', category: 'rapid' })).toEqual([])
    expect(latestGame(all)).toBe(loss)
    expect(latestGame([])).toBeNull()
  })

  it('validates PGN by replaying legal moves', () => {
    expect(validatePgn(PGN)).toEqual({ ok: true, plies: 4 })
    expect(validatePgn('1. e4 e5 2. Ke3').ok).toBe(false)
    expect(validatePgn('').ok).toBe(false)
    expect(validatePgn('[Event "x"]\n\n*').ok).toBe(false)
  })

  it('builds a game from a pasted PGN using only its tags and validates the sample game', () => {
    const game = gameFromPgn(SAMPLE_GAME_PGN, 'sample', 'opera')
    expect(game).toMatchObject({ id: 'opera', result: '1-0', white: { username: 'Paul Morphy', rating: null } })
    expect(validatePgn(SAMPLE_GAME_PGN)).toEqual({ ok: true, plies: 33 })
    expect(() => gameFromPgn('1. e4 e4')).toThrow(GameImportError)
  })
})
