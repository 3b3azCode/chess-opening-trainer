/**
 * Local review storage: versioned IndexedDB (database "cot-reviews").
 *
 * - `reviews`: one completed review per cache identity = provider + game id + content hash +
 *   engine name/build + search settings + classification algorithm version. A change in ANY of
 *   them is a different key, so incompatible or obsolete results are never reused.
 * - `variations`: the user's explored variations per game (PGN with RAV), kept apart from the
 *   immutable review statistics.
 * - Bounded: at most MAX_REVIEWS reviews; the oldest are evicted.
 * - Corrupted records are deleted on read. Storage errors never block reviewing (the caller
 *   continues without a cache).
 * - `games` (v2, Phase 7.5.5): the reviewed games themselves (PGN + metadata), so a review can be
 *   reopened from the list and on other devices of the account.
 * - Partitioned per account (Phase 7.5.4 isolation): guest "cot-reviews", account
 *   "cot-reviews@<userId>" (see createScopedReviewStorage).
 * Training progress lives elsewhere (localStorage "cot.training.results"); nothing is shared.
 */
import type { ImportedGame } from '@/games/game.types'
import { CLASSIFICATION_ALGORITHM_VERSION } from './review.types'
import type { ReviewResult, ReviewSettings } from './review.types'

export const DB_NAME = 'cot-reviews'
export const DB_VERSION = 2
export const MAX_REVIEWS = 50
export const MAX_GAMES = 200

export interface ReviewIdentity {
  readonly provider: string
  readonly gameId: string
  readonly contentHash: string
  readonly engineName: string
  readonly buildId: string
  readonly settings: ReviewSettings
  readonly algorithmVersion: number
}

export function reviewCacheKey(identity: ReviewIdentity): string {
  return [
    identity.provider,
    identity.gameId,
    identity.contentHash,
    identity.engineName,
    identity.buildId,
    `d${identity.settings.depth}`,
    `vd${identity.settings.verifyDepth}`,
    `vt${identity.settings.verifyMs}`,
    `pv${identity.settings.multiPv}`,
    `v${identity.algorithmVersion}`,
  ].join('|')
}

export interface StoredReview {
  readonly cacheKey: string
  readonly gameKey: string
  readonly savedAt: number
  readonly result: ReviewResult
}

export interface StoredVariations {
  readonly gameKey: string
  readonly contentHash: string
  readonly pgn: string
  readonly updatedAt: number
}

/** A reviewed game, kept so it can be reopened (and synced). */
export interface SavedGame {
  readonly gameKey: string
  readonly game: ImportedGame
  /** Whose side the review was opened from ('' when unknown). */
  readonly username: string
  readonly savedAt: number
}

/** Everything a partition holds, for sync and the guest import. */
export interface ReviewRecords {
  readonly games: readonly SavedGame[]
  readonly reviews: readonly StoredReview[]
  readonly variations: readonly StoredVariations[]
}

export function isValidSavedGame(value: unknown): value is SavedGame {
  const saved = value as Partial<SavedGame> | null
  const game = saved?.game as Partial<ImportedGame> | undefined
  return (
    typeof saved === 'object' &&
    saved !== null &&
    typeof saved.gameKey === 'string' &&
    typeof saved.savedAt === 'number' &&
    typeof saved.username === 'string' &&
    typeof game === 'object' &&
    game !== null &&
    typeof game.pgn === 'string' &&
    typeof game.id === 'string' &&
    saved.gameKey === `${game.provider}:${game.id}`
  )
}

export function isValidStoredReview(value: unknown): value is StoredReview {
  const stored = value as Partial<StoredReview> | null
  return typeof stored === 'object' && stored !== null && typeof stored.cacheKey === 'string' && typeof stored.savedAt === 'number' && isValidReview(stored.result) && stored.gameKey === stored.result.gameKey
}

/** What the games list shows for a game with a saved review: its newest review's accuracies. */
export interface ReviewedGameInfo {
  readonly gameKey: string
  readonly savedAt: number
  readonly accuracy: { readonly w: number | null; readonly b: number | null }
}

/** Newest valid review per game key (corrupted or obsolete records are skipped). */
export function summarizeReviewed(records: readonly unknown[]): Map<string, ReviewedGameInfo> {
  const byGame = new Map<string, ReviewedGameInfo>()
  for (const record of records) {
    const stored = record as Partial<StoredReview> | null
    if (stored === null || typeof stored !== 'object' || typeof stored.savedAt !== 'number' || !isValidReview(stored.result)) continue
    const previous = byGame.get(stored.result.gameKey)
    if (previous !== undefined && previous.savedAt >= stored.savedAt) continue
    const { w, b } = stored.result.summary
    byGame.set(stored.result.gameKey, { gameKey: stored.result.gameKey, savedAt: stored.savedAt, accuracy: { w: w.accuracy, b: b.accuracy } })
  }
  return byGame
}

export interface ReviewStorage {
  getReview(cacheKey: string): Promise<ReviewResult | null>
  /** The newest valid review of a game, whatever engine or settings made it (the caller checks). */
  latestReview(gameKey: string): Promise<ReviewResult | null>
  putReview(cacheKey: string, result: ReviewResult): Promise<void>
  deleteReviewsForGame(gameKey: string): Promise<void>
  getVariations(gameKey: string): Promise<StoredVariations | null>
  putVariations(value: StoredVariations): Promise<void>
  count(): Promise<number>
  /** Saved-review indicators for the games list (bounded by MAX_REVIEWS records). */
  listReviewed(): Promise<Map<string, ReviewedGameInfo>>
  putGame(saved: SavedGame): Promise<void>
  /** Reviewed games, newest first. */
  listGames(): Promise<readonly SavedGame[]>
  /** Every valid record (corrupted or obsolete ones are skipped). */
  exportRecords(): Promise<ReviewRecords>
  /** Writes records as they are (keeping their times); invalid ones are ignored. */
  importRecords(records: ReviewRecords): Promise<void>
}

function newestReview(records: readonly unknown[]): ReviewResult | null {
  return records.filter(isValidStoredReview).sort((a, b) => b.savedAt - a.savedAt)[0]?.result ?? null
}

/** Structural check of a stored review; anything else is treated as corrupted. */
export function isValidReview(value: unknown): value is ReviewResult {
  if (typeof value !== 'object' || value === null) return false
  const review = value as Partial<ReviewResult>
  if (review.algorithmVersion !== CLASSIFICATION_ALGORITHM_VERSION) return false
  if (!Array.isArray(review.moves) || !Array.isArray(review.evals)) return false
  if (review.evals.length !== review.moves.length + 1) return false
  if (typeof review.gameKey !== 'string' || typeof review.contentHash !== 'string') return false
  if (review.summary === undefined || review.engine === undefined || review.settings === undefined) return false
  return review.moves.every((move, index) => typeof move === 'object' && move !== null && (move as { ply?: number }).ply === index + 1)
}

// ------------------------------------------------------------------ memory (tests, fallback)

export function createMemoryStorage(): ReviewStorage & { readonly raw: Map<string, unknown> } {
  const reviews = new Map<string, unknown>()
  const variations = new Map<string, StoredVariations>()
  const games = new Map<string, SavedGame>()
  const evictReviews = (): void => {
    while (reviews.size > MAX_REVIEWS) {
      const oldest = [...reviews.entries()].sort((a, b) => (a[1] as StoredReview).savedAt - (b[1] as StoredReview).savedAt)[0]
      if (oldest === undefined) break
      reviews.delete(oldest[0])
    }
  }
  const evictGames = (): void => {
    while (games.size > MAX_GAMES) {
      const oldest = [...games.values()].sort((a, b) => a.savedAt - b.savedAt)[0]
      if (oldest === undefined) break
      games.delete(oldest.gameKey)
    }
  }
  return {
    raw: reviews,
    async putGame(saved) {
      games.set(saved.gameKey, saved)
      evictGames()
    },
    async listGames() {
      return [...games.values()].sort((a, b) => b.savedAt - a.savedAt)
    },
    async exportRecords() {
      return {
        games: [...games.values()].filter(isValidSavedGame),
        reviews: [...reviews.values()].filter(isValidStoredReview),
        variations: [...variations.values()],
      }
    },
    async importRecords(records) {
      for (const saved of records.games) if (isValidSavedGame(saved)) games.set(saved.gameKey, saved)
      for (const stored of records.reviews) if (isValidStoredReview(stored)) reviews.set(stored.cacheKey, stored)
      for (const value of records.variations) if (typeof value.pgn === 'string') variations.set(value.gameKey, value)
      evictReviews()
      evictGames()
    },
    async getReview(key) {
      const stored = reviews.get(key) as StoredReview | undefined
      if (stored === undefined) return null
      if (!isValidReview(stored.result)) {
        reviews.delete(key)
        return null
      }
      return stored.result
    },
    async latestReview(gameKey) {
      return newestReview([...reviews.values()].filter((value) => (value as StoredReview).gameKey === gameKey))
    },
    async putReview(key, result) {
      reviews.set(key, { cacheKey: key, gameKey: result.gameKey, savedAt: Date.now(), result } satisfies StoredReview)
      evictReviews()
    },
    async deleteReviewsForGame(gameKey) {
      for (const [key, value] of [...reviews.entries()]) if ((value as StoredReview).gameKey === gameKey) reviews.delete(key)
    },
    async getVariations(gameKey) {
      return variations.get(gameKey) ?? null
    },
    async putVariations(value) {
      variations.set(value.gameKey, value)
    },
    async count() {
      return reviews.size
    },
    async listReviewed() {
      return summarizeReviewed([...reviews.values()])
    },
  }
}

// ------------------------------------------------------------------ IndexedDB

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'))
  })
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

/** Schema upgrades: every version step is explicit; unknown future versions are left alone. */
export function upgradeSchema(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    const reviews = db.createObjectStore('reviews', { keyPath: 'cacheKey' })
    reviews.createIndex('savedAt', 'savedAt')
    reviews.createIndex('gameKey', 'gameKey')
    db.createObjectStore('variations', { keyPath: 'gameKey' })
  }
  if (oldVersion < 2) {
    const games = db.createObjectStore('games', { keyPath: 'gameKey' })
    games.createIndex('savedAt', 'savedAt')
  }
}

/** Deletes the oldest records of a store beyond `max` (by its savedAt index). */
async function evict(db: IDBDatabase, storeName: string, max: number): Promise<void> {
  const total = await request(db.transaction(storeName).objectStore(storeName).count())
  if (total <= max) return
  const tx = db.transaction(storeName, 'readwrite')
  const cursorReq = tx.objectStore(storeName).index('savedAt').openCursor()
  let remaining = total - max
  cursorReq.onsuccess = () => {
    const cursor = cursorReq.result
    if (cursor === null || remaining <= 0) return
    cursor.delete()
    remaining -= 1
    cursor.continue()
  }
  await done(tx)
}

export function createIndexedDbStorage(factory: IDBFactory = indexedDB, name: string = DB_NAME): ReviewStorage {
  let opened: Promise<IDBDatabase> | null = null
  const open = (): Promise<IDBDatabase> => {
    opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = factory.open(name, DB_VERSION)
      req.onupgradeneeded = (event) => upgradeSchema(req.result, event.oldVersion)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => {
        opened = null
        reject(req.error ?? new Error('Could not open the review database'))
      }
      req.onblocked = () => reject(new Error('The review database is blocked by another tab'))
    })
    return opened
  }
  return {
    async getReview(key) {
      const db = await open()
      const stored = (await request(db.transaction('reviews').objectStore('reviews').get(key))) as StoredReview | undefined
      if (stored === undefined) return null
      if (!isValidReview(stored.result)) {
        const tx = db.transaction('reviews', 'readwrite')
        tx.objectStore('reviews').delete(key)
        await done(tx)
        return null
      }
      return stored.result
    },
    async latestReview(gameKey) {
      const db = await open()
      return newestReview(await request(db.transaction('reviews').objectStore('reviews').index('gameKey').getAll(gameKey)))
    },
    async putReview(key, result) {
      const db = await open()
      const tx = db.transaction('reviews', 'readwrite')
      const store = tx.objectStore('reviews')
      store.put({ cacheKey: key, gameKey: result.gameKey, savedAt: Date.now(), result } satisfies StoredReview)
      await done(tx)
      await evict(db, 'reviews', MAX_REVIEWS)
    },
    async putGame(saved) {
      const db = await open()
      const tx = db.transaction('games', 'readwrite')
      tx.objectStore('games').put(saved)
      await done(tx)
      await evict(db, 'games', MAX_GAMES)
    },
    async listGames() {
      const db = await open()
      const all = (await request(db.transaction('games').objectStore('games').getAll())) as unknown[]
      return all.filter(isValidSavedGame).sort((a, b) => b.savedAt - a.savedAt)
    },
    async exportRecords() {
      const db = await open()
      const tx = db.transaction(['games', 'reviews', 'variations'])
      const [games, reviews, variations] = await Promise.all([
        request(tx.objectStore('games').getAll()) as Promise<unknown[]>,
        request(tx.objectStore('reviews').getAll()) as Promise<unknown[]>,
        request(tx.objectStore('variations').getAll()) as Promise<StoredVariations[]>,
      ])
      return { games: games.filter(isValidSavedGame), reviews: reviews.filter(isValidStoredReview), variations: variations.filter((value) => typeof value?.pgn === 'string') }
    },
    async importRecords(records) {
      const db = await open()
      const tx = db.transaction(['games', 'reviews', 'variations'], 'readwrite')
      for (const saved of records.games) if (isValidSavedGame(saved)) tx.objectStore('games').put(saved)
      for (const stored of records.reviews) if (isValidStoredReview(stored)) tx.objectStore('reviews').put(stored)
      for (const value of records.variations) if (typeof value.pgn === 'string') tx.objectStore('variations').put(value)
      await done(tx)
      await evict(db, 'reviews', MAX_REVIEWS)
      await evict(db, 'games', MAX_GAMES)
    },
    async deleteReviewsForGame(gameKey) {
      const db = await open()
      const tx = db.transaction('reviews', 'readwrite')
      const index = tx.objectStore('reviews').index('gameKey')
      const cursorReq = index.openKeyCursor(IDBKeyRange.only(gameKey))
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result
        if (cursor === null) return
        tx.objectStore('reviews').delete(cursor.primaryKey)
        cursor.continue()
      }
      await done(tx)
    },
    async getVariations(gameKey) {
      const db = await open()
      const stored = (await request(db.transaction('variations').objectStore('variations').get(gameKey))) as StoredVariations | undefined
      return stored !== undefined && typeof stored.pgn === 'string' ? stored : null
    },
    async putVariations(value) {
      const db = await open()
      const tx = db.transaction('variations', 'readwrite')
      tx.objectStore('variations').put(value)
      await done(tx)
    },
    async count() {
      const db = await open()
      return request(db.transaction('reviews').objectStore('reviews').count())
    },
    async listReviewed() {
      const db = await open()
      return summarizeReviewed(await request(db.transaction('reviews').objectStore('reviews').getAll()))
    },
  }
}

/** IndexedDB when available, otherwise a memory store (reviews then live only for the session). */
export function createDefaultStorage(name: string = DB_NAME): ReviewStorage {
  return typeof indexedDB === 'undefined' ? createMemoryStorage() : createIndexedDbStorage(indexedDB, name)
}

/**
 * Review storage that follows the account partition: every call goes to the storage of the
 * scope current at call time. `onWrite` is told about local writes (for sync).
 */
export function createScopedReviewStorage(
  scope: () => string | null,
  make: (scope: string | null) => ReviewStorage = (of) => createDefaultStorage(of === null ? DB_NAME : `${DB_NAME}@${of}`),
): ReviewStorage & {
  readonly of: (scope: string | null) => ReviewStorage
  readonly onWrite: (listener: () => void) => () => void
  /** TEST ONLY: forgets the opened storages (memory storages start empty again). */
  readonly resetForTests: () => void
} {
  const byScope = new Map<string | null, ReviewStorage>()
  const listeners = new Set<() => void>()
  const of = (key: string | null): ReviewStorage => {
    let storage = byScope.get(key)
    if (storage === undefined) {
      storage = make(key)
      byScope.set(key, storage)
    }
    return storage
  }
  const wrote = <T>(promise: Promise<T>): Promise<T> =>
    promise.then((value) => {
      for (const listener of listeners) listener()
      return value
    })
  return {
    of,
    resetForTests: () => byScope.clear(),
    onWrite: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getReview: (key) => of(scope()).getReview(key),
    latestReview: (gameKey) => of(scope()).latestReview(gameKey),
    putReview: (key, result) => wrote(of(scope()).putReview(key, result)),
    deleteReviewsForGame: (gameKey) => wrote(of(scope()).deleteReviewsForGame(gameKey)),
    getVariations: (gameKey) => of(scope()).getVariations(gameKey),
    putVariations: (value) => wrote(of(scope()).putVariations(value)),
    count: () => of(scope()).count(),
    listReviewed: () => of(scope()).listReviewed(),
    putGame: (saved) => wrote(of(scope()).putGame(saved)),
    listGames: () => of(scope()).listGames(),
    exportRecords: () => of(scope()).exportRecords(),
    // Imports come from sync or the guest import: not local changes.
    importRecords: (records) => of(scope()).importRecords(records),
  }
}
