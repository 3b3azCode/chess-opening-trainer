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
 * Training progress lives elsewhere (localStorage "cot.training.results"); nothing is shared.
 */
import { CLASSIFICATION_ALGORITHM_VERSION } from './review.types'
import type { ReviewResult, ReviewSettings } from './review.types'

export const DB_NAME = 'cot-reviews'
export const DB_VERSION = 1
export const MAX_REVIEWS = 50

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
  putReview(cacheKey: string, result: ReviewResult): Promise<void>
  deleteReviewsForGame(gameKey: string): Promise<void>
  getVariations(gameKey: string): Promise<StoredVariations | null>
  putVariations(value: StoredVariations): Promise<void>
  count(): Promise<number>
  /** Saved-review indicators for the games list (bounded by MAX_REVIEWS records). */
  listReviewed(): Promise<Map<string, ReviewedGameInfo>>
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
  return {
    raw: reviews,
    async getReview(key) {
      const stored = reviews.get(key) as StoredReview | undefined
      if (stored === undefined) return null
      if (!isValidReview(stored.result)) {
        reviews.delete(key)
        return null
      }
      return stored.result
    },
    async putReview(key, result) {
      reviews.set(key, { cacheKey: key, gameKey: result.gameKey, savedAt: Date.now(), result } satisfies StoredReview)
      while (reviews.size > MAX_REVIEWS) {
        const oldest = [...reviews.entries()].sort((a, b) => (a[1] as StoredReview).savedAt - (b[1] as StoredReview).savedAt)[0]
        if (oldest === undefined) break
        reviews.delete(oldest[0])
      }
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
}

export function createIndexedDbStorage(factory: IDBFactory = indexedDB): ReviewStorage {
  let opened: Promise<IDBDatabase> | null = null
  const open = (): Promise<IDBDatabase> => {
    opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = factory.open(DB_NAME, DB_VERSION)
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
    async putReview(key, result) {
      const db = await open()
      const tx = db.transaction('reviews', 'readwrite')
      const store = tx.objectStore('reviews')
      store.put({ cacheKey: key, gameKey: result.gameKey, savedAt: Date.now(), result } satisfies StoredReview)
      await done(tx)
      // Evict the oldest reviews beyond the bound.
      const total = await request(db.transaction('reviews').objectStore('reviews').count())
      if (total > MAX_REVIEWS) {
        const evict = db.transaction('reviews', 'readwrite')
        const cursorReq = evict.objectStore('reviews').index('savedAt').openCursor()
        let remaining = total - MAX_REVIEWS
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result
          if (cursor === null || remaining <= 0) return
          cursor.delete()
          remaining -= 1
          cursor.continue()
        }
        await done(evict)
      }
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
export function createDefaultStorage(): ReviewStorage {
  return typeof indexedDB === 'undefined' ? createMemoryStorage() : createIndexedDbStorage()
}
