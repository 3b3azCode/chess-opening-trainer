/**
 * Sync of reviewed games, the versioned analysis cache and explored variations (Phase 7.5.5).
 * Pure: rows, index and plan. The sync store does the I/O.
 *
 * Rules:
 * - Games: union by game key (a game's PGN never changes for a key).
 * - Reviews: by cache key = the full analysis identity (provider, game, content hash, engine name
 *   + build, search settings, classification algorithm version). Results of another engine
 *   build, other settings or an older algorithm are different keys and are never mixed up. When
 *   both sides have a key (Reanalyze), the newer saved copy wins. Results whose algorithm version
 *   this app does not know are not stored locally (isValidReview).
 * - Variations: newest edit wins, and only for the same game content.
 * - Bounds: this device keeps the newest MAX_REVIEWS reviews and MAX_GAMES games, so only the
 *   newest ones are pulled (pulling more would just be evicted and pulled again each round).
 *   Everything this device has is pushed; the account keeps the full history.
 */
import { hash } from '@/games/game-import.service'
import type { ImportedGame } from '@/games/game.types'
import type { ReviewRecords, SavedGame, StoredReview, StoredVariations } from '@/review/review.storage'
import { MAX_GAMES, MAX_REVIEWS, isValidSavedGame, isValidStoredReview } from '@/review/review.storage'

/** What the account has: key -> time (games: saved, reviews: saved, variations: edited). */
export interface GameIndex {
  readonly games: Readonly<Record<string, number>>
  readonly reviews: Readonly<Record<string, number>>
  readonly variations: Readonly<Record<string, number>>
}

export interface GameKeys {
  readonly games: readonly string[]
  readonly reviews: readonly string[]
  readonly variations: readonly string[]
}

export interface GamesPlan {
  readonly pull: GameKeys
  readonly push: ReviewRecords
}

const newest = (index: Readonly<Record<string, number>>, limit: number): Set<string> =>
  new Set(
    Object.entries(index)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key]) => key),
  )

export function planGamesSync(local: ReviewRecords, remote: GameIndex): GamesPlan {
  const localGames = new Map(local.games.map((saved) => [saved.gameKey, saved]))
  const localReviews = new Map(local.reviews.map((stored) => [stored.cacheKey, stored]))
  const localVariations = new Map(local.variations.map((value) => [value.gameKey, value]))

  const pullGames = [...newest(remote.games, MAX_GAMES)].filter((key) => !localGames.has(key))
  const pullReviews = [...newest(remote.reviews, MAX_REVIEWS)].filter((key) => {
    const mine = localReviews.get(key)
    return mine === undefined || (remote.reviews[key] ?? 0) > mine.savedAt
  })
  const known = new Set([...localGames.keys(), ...pullGames])
  const pullVariations = Object.entries(remote.variations)
    .filter(([key, at]) => known.has(key) && at > (localVariations.get(key)?.updatedAt ?? -1))
    .map(([key]) => key)

  return {
    pull: { games: pullGames, reviews: pullReviews, variations: pullVariations },
    push: {
      games: local.games.filter((saved) => remote.games[saved.gameKey] === undefined),
      reviews: local.reviews.filter((stored) => stored.savedAt > (remote.reviews[stored.cacheKey] ?? -1)),
      variations: local.variations.filter((value) => value.updatedAt > (remote.variations[value.gameKey] ?? -1)),
    },
  }
}

export const keysEmpty = (keys: GameKeys): boolean => keys.games.length + keys.reviews.length + keys.variations.length === 0
export const recordsEmpty = (records: ReviewRecords): boolean => records.games.length + records.reviews.length + records.variations.length === 0

export function indexOf(records: ReviewRecords): GameIndex {
  return {
    games: Object.fromEntries(records.games.map((saved) => [saved.gameKey, saved.savedAt])),
    reviews: Object.fromEntries(records.reviews.map((stored) => [stored.cacheKey, stored.savedAt])),
    variations: Object.fromEntries(records.variations.map((value) => [value.gameKey, value.updatedAt])),
  }
}

// ------------------------------------------------------------------------------------------------
// Rows (supabase/migrations: saved_games, game_reviews, game_variations).
// ------------------------------------------------------------------------------------------------
const iso = (ms: number): string => new Date(ms).toISOString()
const ms = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string') return null
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? null : parsed
}

export interface SavedGameRow {
  readonly game_key: string
  readonly provider: string
  readonly content_hash: string
  readonly pgn: string
  readonly metadata: { readonly game: Omit<ImportedGame, 'pgn'>; readonly username: string; readonly savedAt: number }
  readonly played_at: string | null
}

export function savedGameRow(saved: SavedGame): SavedGameRow {
  const { pgn, ...game } = saved.game
  return {
    game_key: saved.gameKey,
    provider: saved.game.provider,
    content_hash: hash(pgn.trim()),
    pgn,
    metadata: { game, username: saved.username, savedAt: saved.savedAt },
    played_at: saved.game.playedAt === null ? null : iso(saved.game.playedAt),
  }
}

export function savedGameFromRow(row: { game_key?: unknown; pgn?: unknown; metadata?: unknown }): SavedGame | null {
  const metadata = row.metadata as Partial<SavedGameRow['metadata']> | null
  if (typeof row.pgn !== 'string' || metadata === null || typeof metadata !== 'object' || typeof metadata.game !== 'object') return null
  const saved = { gameKey: row.game_key, game: { ...metadata.game, pgn: row.pgn }, username: metadata.username, savedAt: metadata.savedAt }
  return isValidSavedGame(saved) ? saved : null
}

export interface ReviewRow {
  readonly cache_key: string
  readonly game_key: string
  readonly content_hash: string
  readonly engine_name: string
  readonly engine_build: string
  readonly settings: StoredReview['result']['settings']
  readonly algorithm_version: number
  readonly result: StoredReview['result']
  readonly saved_at: string
}

export function reviewRow(stored: StoredReview): ReviewRow {
  return {
    cache_key: stored.cacheKey,
    game_key: stored.gameKey,
    content_hash: stored.result.contentHash,
    engine_name: stored.result.engine.name,
    engine_build: stored.result.engine.buildId,
    settings: stored.result.settings,
    algorithm_version: stored.result.algorithmVersion,
    result: stored.result,
    saved_at: iso(stored.savedAt),
  }
}

/** A review read back; null when malformed or of an analysis version this app does not know. */
export function reviewFromRow(row: { cache_key?: unknown; game_key?: unknown; result?: unknown; saved_at?: unknown }): StoredReview | null {
  const stored = { cacheKey: row.cache_key, gameKey: row.game_key, savedAt: ms(row.saved_at), result: row.result }
  return isValidStoredReview(stored) ? stored : null
}

export interface VariationRow {
  readonly game_key: string
  readonly content_hash: string
  readonly pgn: string
  readonly client_updated_at: string
}

export function variationRow(value: StoredVariations): VariationRow {
  return { game_key: value.gameKey, content_hash: value.contentHash, pgn: value.pgn, client_updated_at: iso(value.updatedAt) }
}

export function variationFromRow(row: { game_key?: unknown; content_hash?: unknown; pgn?: unknown; client_updated_at?: unknown }): StoredVariations | null {
  const updatedAt = ms(row.client_updated_at)
  if (typeof row.game_key !== 'string' || typeof row.content_hash !== 'string' || typeof row.pgn !== 'string' || updatedAt === null) return null
  return { gameKey: row.game_key, contentHash: row.content_hash, pgn: row.pgn, updatedAt }
}

export const timeOf = ms
