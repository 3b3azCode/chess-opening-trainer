/**
 * Review store: game list (import), the current review session and its navigation.
 *
 * - The review timeline is ONE ChessStore whose MAIN LINE is the original game. User variations
 *   are branches of its move tree; the original classifications, evaluations, accuracy and graph
 *   live in `result` and are never modified by exploration.
 * - Counts, matching-move lists and the graph all derive from `result.moves`.
 * - The engine is the app's shared always-on Stockfish; this store only borrows a
 *   low-priority scheduler client and never disables or reconfigures the engine.
 */
import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'
import { useStore } from 'zustand'
import { GameImportError } from '@/games/game.types'
import type { GameFilter } from '@/games/game-import.service'
import { fetchRecentGames, hash } from '@/games/game-import.service'
import type { RemoteProvider } from '@/games/game-import.service'
import type { ImportedGame } from '@/games/game.types'
import { createBranchingService, createChessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'
import type { Color } from '@/chess'
import { loadBookLookup } from './book'
import { createStoreEngineAdapter } from './review.engine'
import type { ReviewEngineAdapter } from './review.engine'
import type { ReviewPool } from './review.pool'
import { matchingMoves } from './review.metrics'
import { PositionEvalCache } from './review.analyzer'
import { loadReviewGame, resolveReviewSettings, ReviewError, runReview } from './review.pipeline'
import { createScopedReviewStorage, reviewCacheKey } from './review.storage'
import type { ReviewedGameInfo, ReviewStorage, SavedGame } from './review.storage'
import { onStorageScopeChange, storageScope } from '@/storage/storage-scope'
import { CLASSIFICATION_ALGORITHM_VERSION } from './review.types'
import type { ReviewCategory, ReviewedMove, ReviewProgress, ReviewResult, ReviewSettings } from './review.types'

export type ReviewPhase = 'idle' | 'engine-loading' | 'analyzing' | 'ready' | 'error' | 'cancelled'

export interface Selection {
  readonly color: Color
  readonly category: ReviewCategory
  /** Index inside the matching list (chronological). */
  readonly index: number
}

export interface GamesError {
  readonly code: string
  readonly message: string
  readonly retryAfterSeconds?: number
}

export interface ReviewState {
  readonly provider: RemoteProvider
  readonly username: string
  readonly games: readonly ImportedGame[]
  readonly gamesStatus: 'idle' | 'loading' | 'ready' | 'error'
  readonly gamesError: GamesError | null
  readonly skipped: number
  readonly searched: { provider: RemoteProvider; username: string } | null
  readonly filter: GameFilter
  /** Games with a saved review (game key -> newest review's accuracies), for the games list. */
  readonly reviewed: ReadonlyMap<string, ReviewedGameInfo>
  /** Reviewed games (newest first), to reopen a review; synced with the account. */
  readonly saved: readonly SavedGame[]

  readonly game: ImportedGame | null
  /** Colour of the reviewed player (the searched user, else White). */
  readonly perspective: Color
  readonly phase: ReviewPhase
  readonly progress: ReviewProgress | null
  /** The engines of the running review, for the loading panel (several workers, or the shared engine). */
  readonly analyzer: { readonly name: string; readonly threads: number | null; readonly workers: number } | null
  readonly error: string | null
  readonly result: ReviewResult | null
  readonly partial: readonly ReviewedMove[]
  readonly fromCache: boolean
  readonly view: 'summary' | 'moves'
  readonly selection: Selection | null
  /** The review timeline (main line = the original game). */
  readonly chess: StoreApi<ChessStore> | null
}

export interface ReviewActions {
  setProvider: (provider: RemoteProvider) => void
  setUsername: (username: string) => void
  setFilter: (filter: Partial<GameFilter>) => void
  loadGames: () => Promise<void>
  cancelLoadGames: () => void
  /** Reloads the saved-review indicators from storage (storage errors leave them unchanged). */
  refreshReviewed: () => Promise<void>
  /** Reloads the reviewed-games list and the indicators (after sync or an account switch). */
  refreshSaved: () => Promise<void>
  openGame: (game: ImportedGame, username?: string) => Promise<void>
  cancelReview: () => void
  retryReview: () => Promise<void>
  /** Deletes the cached review of this game and analyzes it again. */
  reanalyze: () => Promise<void>
  closeReview: () => void
  /** After sign-out: the open review, the game list and the username belong to that account. */
  forgetAccount: () => void
  setPerspective: (color: Color) => void
  setView: (view: 'summary' | 'moves') => void
  startMoveReview: () => void
  /** Click on a count: first match, then cycle (wraps). Zero counts do nothing. */
  selectCategory: (color: Color, category: ReviewCategory) => void
  stepMatching: (delta: 1 | -1) => void
  clearSelection: () => void
  /** Original-game position after `ply` plies (0 = start). Preserves any explored variation. */
  goToOriginalPly: (ply: number) => void
  jumpToSan: (san: string) => boolean
  stepCritical: (delta: 1 | -1) => boolean
}

export type ReviewStore = ReviewState & ReviewActions

export interface ReviewDeps {
  readonly engine: ReviewEngineAdapter
  readonly storage: ReviewStorage
  readonly loadBook: () => Promise<((fen: string) => boolean) | null>
  readonly fetchGames: typeof fetchRecentGames
  readonly sessionStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
  readonly localStorage: Pick<Storage, 'getItem' | 'setItem'> | null
  readonly variationDebounceMs?: number
}

const SOURCE_KEY = 'cot.review.source'
const CURRENT_KEY = 'cot.review.current'
const CRITICAL: ReadonlySet<string> = new Set(['blunder', 'mistake', 'miss'])

/** Ids of the original game's nodes in ply order (the main line of the tree). */
export function mainLineNodeIds(chess: StoreApi<ChessStore>): string[] {
  const tree = chess.getState().getTree()
  const ids: string[] = []
  for (let node = tree.nodes.get(tree.rootId); node !== undefined; ) {
    const next = tree.nodes.get(node.children[0] ?? '')
    if (next === undefined) break
    ids.push(next.id)
    node = next
  }
  return ids
}

export function contentHashOf(game: ImportedGame): string {
  return hash(game.pgn.trim())
}

export function gameKeyOf(game: ImportedGame): string {
  return `${game.provider}:${game.id}`
}

function readSource(storage: ReviewDeps['localStorage']): { provider: RemoteProvider; username: string } | null {
  try {
    const raw = storage?.getItem(SOURCE_KEY)
    if (raw === null || raw === undefined) return null
    const parsed = JSON.parse(raw) as { provider?: string; username?: string }
    if ((parsed.provider === 'chesscom' || parsed.provider === 'lichess') && typeof parsed.username === 'string') {
      return { provider: parsed.provider, username: parsed.username }
    }
  } catch {
    // Corrupted preference: ignore.
  }
  return null
}

export function createReviewStore(deps: ReviewDeps): StoreApi<ReviewStore> {
  // Position evaluations per engine build, kept for this store's lifetime: Retry, Resume and
  // Reanalyze of the same game only search positions that are not cached yet.
  const evalCaches = new Map<string, PositionEvalCache>()
  const freshEvalCache = (engineId: string): PositionEvalCache => {
    const cache = new PositionEvalCache()
    evalCaches.set(engineId, cache)
    return cache
  }
  const evalCacheFor = (engineId: string): PositionEvalCache => {
    let cache = evalCaches.get(engineId)
    if (cache === undefined) {
      cache = new PositionEvalCache()
      evalCaches.set(engineId, cache)
    }
    return cache
  }
  const remembered = readSource(deps.localStorage)
  return createStore<ReviewStore>()((set, get) => {
    let gamesAbort: AbortController | null = null
    let reviewAbort: AbortController | null = null
    let runToken = 0
    let unsubscribeVariations: (() => void) | null = null
    let variationTimer: ReturnType<typeof setTimeout> | null = null
    let book: ((fen: string) => boolean) | null | undefined
    /** Username the open game was opened for (its side), kept with the saved game. */
    let openedAs = ''

    /** Keeps the game of a finished review, so it can be reopened here and on other devices. */
    const saveGame = async (game: ImportedGame, onlyIfMissing: boolean): Promise<void> => {
      try {
        const gameKey = gameKeyOf(game)
        if (onlyIfMissing && (await deps.storage.listGames()).some((saved) => saved.gameKey === gameKey)) return
        await deps.storage.putGame({ gameKey, game, username: openedAs, savedAt: Date.now() })
        await get().refreshSaved()
      } catch {
        // Optional: the review itself is unaffected.
      }
    }

    const loadBookOnce = async (): Promise<((fen: string) => boolean) | null> => {
      if (book !== undefined) return book
      try {
        book = await deps.loadBook()
      } catch {
        book = null
      }
      return book
    }

    const stopVariationSync = (): void => {
      unsubscribeVariations?.()
      unsubscribeVariations = null
      if (variationTimer !== null) clearTimeout(variationTimer)
      variationTimer = null
    }

    const syncVariations = (game: ImportedGame, chess: StoreApi<ChessStore>): void => {
      stopVariationSync()
      let version = chess.getState().snapshot.treeVersion
      unsubscribeVariations = chess.subscribe((state) => {
        if (state.snapshot.treeVersion === version) return
        version = state.snapshot.treeVersion
        if (variationTimer !== null) clearTimeout(variationTimer)
        variationTimer = setTimeout(() => {
          variationTimer = null
          void deps.storage
            .putVariations({
              gameKey: gameKeyOf(game),
              contentHash: contentHashOf(game),
              pgn: chess.getState().exportPgn('with-variations'),
              updatedAt: Date.now(),
            })
            .catch(() => undefined)
        }, deps.variationDebounceMs ?? 400)
      })
    }

    const analyze = async (reuse: boolean): Promise<void> => {
      const { game, chess } = get()
      if (game === null || chess === null) return
      reviewAbort?.abort()
      const abort = new AbortController()
      reviewAbort = abort
      const token = ++runToken
      const current = (): boolean => token === runToken && !abort.signal.aborted
      const keep = reuse ? get().partial : []
      set({ phase: 'engine-loading', error: null, progress: null, result: null, fromCache: false, partial: keep })
      let client: ReturnType<ReviewEngineAdapter['client']> | null = null
      let pool: ReviewPool | null = null
      try {
        deps.engine.ensure()
        const settings = resolveReviewSettings(undefined)
        const open = (saved: ReviewResult): void => {
          set({ result: saved, phase: 'ready', fromCache: true, view: 'summary', partial: saved.moves })
          void saveGame(game, true)
        }
        // A saved review of this exact game, engine and settings opens at once: it must not wait
        // for the engine (about 99 MB), which keeps loading in the background.
        if (reuse) {
          const saved = await deps.storage.latestReview(gameKeyOf(game)).catch(() => null)
          if (!current()) return
          if (
            saved !== null &&
            saved.contentHash === contentHashOf(game) &&
            deps.engine.isCurrentBuild(saved.engine.buildId) &&
            (Object.keys(settings) as (keyof ReviewSettings)[]).every((key) => saved.settings[key] === settings[key])
          ) {
            open(saved)
            return
          }
        }
        // This review's own engines when the device can run them, otherwise the shared engine.
        const own = (await deps.engine.pool?.().catch(() => null)) ?? null
        if (!current()) {
          own?.pool.dispose()
          return
        }
        pool = own?.pool ?? null
        const info = own?.info ?? (await deps.engine.whenReady(abort.signal))
        if (!current()) return
        const cacheKey = reviewCacheKey({
          provider: game.provider,
          gameId: game.id,
          contentHash: contentHashOf(game),
          engineName: info.name,
          buildId: info.buildId,
          settings,
          algorithmVersion: CLASSIFICATION_ALGORITHM_VERSION,
        })
        if (reuse) {
          const cached = await deps.storage.getReview(cacheKey).catch(() => null)
          if (!current()) return
          if (cached !== null) {
            open(cached)
            return
          }
        }
        const isBook = await loadBookOnce()
        if (!current()) return
        const parsed = loadReviewGame(game.pgn)
        set({ analyzer: { name: info.name, threads: info.threads, workers: pool?.clients.length ?? 1 }, phase: 'analyzing', progress: { stage: 'scan', completed: 0, total: parsed.records.length, currentPly: null, currentSan: null, depth: settings.depth } })
        if (pool === null) client = deps.engine.client()
        const collected: ReviewedMove[] = [...keep]
        const result = await runReview(parsed, {
          clients: pool?.clients ?? (client === null ? [] : [client]),
          gameKey: gameKeyOf(game),
          contentHash: contentHashOf(game),
          settings,
          isBook,
          engineInfo: () => info,
          // Reanalyze (reuse = false) starts from an empty position cache: a genuinely new analysis.
          cache: reuse ? evalCacheFor(`${info.name}|${info.buildId}`) : freshEvalCache(`${info.name}|${info.buildId}`),
          signal: abort.signal,
          onProgress: (progress) => {
            if (current()) set({ progress })
          },
          onMove: (move) => {
            collected[move.ply - 1] = move
            if (current()) set({ partial: [...collected] })
          },
        })
        if (!current()) return
        const frozen = Object.freeze({ ...result, moves: Object.freeze([...result.moves]) }) as ReviewResult
        set({ result: frozen, phase: 'ready', view: 'summary', partial: frozen.moves, progress: null })
        void deps.storage
          .putReview(cacheKey, frozen)
          .then(() => saveGame(game, false))
          .catch(() => undefined)
      } catch (error) {
        if (!current()) {
          if (token === runToken && abort.signal.aborted) set({ phase: 'cancelled' })
          return
        }
        if (error instanceof DOMException && error.name === 'AbortError') return
        const message = error instanceof Error ? error.message : 'The review failed.'
        set({ phase: error instanceof ReviewError && error.code === 'cancelled' ? 'cancelled' : 'error', error: message })
      } finally {
        client?.dispose()
        pool?.dispose()
        if (reviewAbort === abort && token === runToken) reviewAbort = null
      }
    }

    return {
      provider: remembered?.provider ?? 'chesscom',
      username: remembered?.username ?? '',
      games: [],
      gamesStatus: 'idle',
      gamesError: null,
      skipped: 0,
      searched: null,
      filter: { outcome: 'all', category: 'all' },
      reviewed: new Map(),
      saved: [],
      game: null,
      perspective: 'w',
      phase: 'idle',
      progress: null,
      analyzer: null,
      error: null,
      result: null,
      partial: [],
      fromCache: false,
      view: 'summary',
      selection: null,
      chess: null,

      setProvider: (provider) => set({ provider }),
      setUsername: (username) => set({ username }),
      setFilter: (filter) => set((state) => ({ filter: { ...state.filter, ...filter } })),
      refreshReviewed: async () => {
        try {
          set({ reviewed: await deps.storage.listReviewed() })
        } catch {
          // The list simply shows no indicators.
        }
      },
      refreshSaved: async () => {
        try {
          const [saved, reviewed] = await Promise.all([deps.storage.listGames(), deps.storage.listReviewed()])
          set({ saved, reviewed })
        } catch {
          // The list simply stays as it was.
        }
      },

      loadGames: async () => {
        const { provider, username } = get()
        gamesAbort?.abort()
        const abort = new AbortController()
        gamesAbort = abort
        set({ gamesStatus: 'loading', gamesError: null })
        try {
          const { games, skipped } = await deps.fetchGames(provider, username, { signal: abort.signal })
          if (gamesAbort !== abort) return
          set({ games, skipped, gamesStatus: 'ready', searched: { provider, username: username.trim() } })
          try {
            deps.localStorage?.setItem(SOURCE_KEY, JSON.stringify({ provider, username: username.trim() }))
          } catch {
            // Preference storage is optional.
          }
        } catch (error) {
          if (gamesAbort !== abort) return
          if (error instanceof GameImportError && error.code === 'cancelled') {
            set({ gamesStatus: 'idle' })
            return
          }
          const known = error instanceof GameImportError
          set({
            gamesStatus: 'error',
            games: [],
            gamesError: {
              code: known ? error.code : 'unknown',
              message: error instanceof Error ? error.message : 'Games could not be loaded.',
              ...(known && error.retryAfterSeconds !== undefined ? { retryAfterSeconds: error.retryAfterSeconds } : {}),
            },
          })
        } finally {
          if (gamesAbort === abort) gamesAbort = null
        }
      },
      cancelLoadGames: () => {
        gamesAbort?.abort()
        gamesAbort = null
        if (get().gamesStatus === 'loading') set({ gamesStatus: 'idle' })
      },

      openGame: async (game, username) => {
        openedAs = username ?? ''
        reviewAbort?.abort()
        stopVariationSync()
        const chess = createChessStore(createBranchingService())
        if (!chess.getState().loadPgn(game.pgn)) {
          set({ game, chess: null, phase: 'error', error: 'This game’s PGN is not valid.', result: null, partial: [], selection: null })
          return
        }
        const name = (username ?? get().searched?.username ?? '').toLowerCase()
        const side: Color = name !== '' && game.black.username.toLowerCase() === name ? 'b' : 'w'
        chess.getState().setOrientation(side)
        chess.getState().goToStart()
        try {
          deps.sessionStorage?.setItem(CURRENT_KEY, JSON.stringify({ game, side, owner: storageScope() }))
        } catch {
          // Optional: only lets a page refresh reopen the review.
        }
        set({ game, chess, perspective: side, phase: 'engine-loading', result: null, partial: [], progress: null, error: null, selection: null, view: 'summary', fromCache: false })
        const saved = await deps.storage.getVariations(gameKeyOf(game)).catch(() => null)
        if (saved !== null && saved.contentHash === contentHashOf(game) && get().chess === chess) {
          // Restore explored variations; the original main line is unchanged by construction.
          const mainBefore = chess.getState().exportPgn('main-line')
          if (chess.getState().loadPgn(saved.pgn) && chess.getState().exportPgn('main-line') !== mainBefore) {
            chess.getState().loadPgn(game.pgn)
          }
          chess.getState().goToStart()
        }
        syncVariations(game, chess)
        await analyze(true)
      },

      cancelReview: () => {
        reviewAbort?.abort()
        if (get().phase === 'analyzing' || get().phase === 'engine-loading') set({ phase: 'cancelled' })
      },
      retryReview: async () => {
        await analyze(true)
      },
      reanalyze: async () => {
        const { game } = get()
        if (game === null) return
        await deps.storage.deleteReviewsForGame(gameKeyOf(game)).catch(() => undefined)
        set({ partial: [], result: null, selection: null })
        await analyze(false)
      },
      closeReview: () => {
        reviewAbort?.abort()
        runToken += 1
        stopVariationSync()
        try {
          deps.sessionStorage?.removeItem(CURRENT_KEY)
        } catch {
          // ignore
        }
        set({ game: null, chess: null, phase: 'idle', result: null, partial: [], progress: null, error: null, selection: null, view: 'summary' })
      },

      forgetAccount: () => {
        get().cancelLoadGames()
        get().closeReview()
        evalCaches.clear()
        try {
          deps.localStorage?.setItem(SOURCE_KEY, JSON.stringify({ provider: get().provider, username: '' }))
        } catch {
          // ignore
        }
        set({ username: '', games: [], gamesStatus: 'idle', gamesError: null, skipped: 0, searched: null })
      },

      setPerspective: (color) => {
        set({ perspective: color })
        get().chess?.getState().setOrientation(color)
      },
      setView: (view) => set({ view }),
      startMoveReview: () => {
        set({ view: 'moves' })
        get().goToOriginalPly(0)
      },

      selectCategory: (color, category) => {
        const { result, selection } = get()
        if (result === null) return
        const matches = matchingMoves(result.moves, color, category)
        if (matches.length === 0) return
        const index = selection !== null && selection.color === color && selection.category === category ? (selection.index + 1) % matches.length : 0
        set({ selection: { color, category, index } })
        get().goToOriginalPly((matches[index] as ReviewedMove).ply)
      },
      stepMatching: (delta) => {
        const { result, selection } = get()
        if (result === null || selection === null) return
        const matches = matchingMoves(result.moves, selection.color, selection.category)
        if (matches.length === 0) return
        const index = (selection.index + delta + matches.length) % matches.length
        set({ selection: { ...selection, index } })
        get().goToOriginalPly((matches[index] as ReviewedMove).ply)
      },
      clearSelection: () => set({ selection: null }),

      goToOriginalPly: (ply) => {
        const chess = get().chess
        if (chess === null) return
        if (ply <= 0) {
          chess.getState().goToNode(chess.getState().getTree().rootId)
          return
        }
        const id = mainLineNodeIds(chess)[ply - 1]
        if (id !== undefined) chess.getState().goToNode(id)
      },
      jumpToSan: (san) => {
        const { result } = get()
        const wanted = san.trim().replace(/[+#]$/, '').toLowerCase()
        if (result === null || wanted === '') return false
        const move = result.moves.find((item) => item.san.replace(/[+#]$/, '').toLowerCase() === wanted)
        if (move === undefined) return false
        get().goToOriginalPly(move.ply)
        return true
      },
      stepCritical: (delta) => {
        const { result, chess, perspective } = get()
        if (result === null || chess === null) return false
        const ids = mainLineNodeIds(chess)
        const snapshot = chess.getState().snapshot
        const index = ids.indexOf(snapshot.nodeId)
        // Inside a variation the original position it branches from is the reference point.
        let currentPly = index + 1
        if (index === -1) {
          const tree = chess.getState().getTree()
          let id: string | null = snapshot.nodeId
          while (id !== null && !(tree.nodes.get(id)?.onMainLine ?? false)) id = tree.nodes.get(id)?.parentId ?? null
          currentPly = id === null || id === tree.rootId ? 0 : ids.indexOf(id) + 1
        }
        const critical = result.moves.filter((move) => move.color === perspective && CRITICAL.has(move.category))
        const target = delta === 1 ? critical.find((move) => move.ply > currentPly) : [...critical].reverse().find((move) => move.ply < currentPly)
        if (target === undefined) return false
        set({ selection: null })
        get().goToOriginalPly(target.ply)
        return true
      },
    }
  })
}

function browserStorage<K extends 'localStorage' | 'sessionStorage'>(name: K): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window[name]
  } catch {
    return null
  }
}

/** Review storage of the current account partition (guest or signed-in account). */
export const reviewStorage = createScopedReviewStorage(storageScope)

export const reviewStore = createReviewStore({
  engine: createStoreEngineAdapter(),
  storage: reviewStorage,
  loadBook: loadBookLookup,
  fetchGames: fetchRecentGames,
  sessionStorage: browserStorage('sessionStorage'),
  localStorage: browserStorage('localStorage'),
})

// Account switch: show that account's reviews. Leaving an account also clears what it had open,
// because visitors can use the analysis page. A visitor who signs in keeps the open review.
let lastScope = storageScope()
onStorageScopeChange(() => {
  if (lastScope !== null) reviewStore.getState().forgetAccount()
  lastScope = storageScope()
  void reviewStore.getState().refreshSaved()
})

export function useReviewStore<T>(selector: (state: ReviewStore) => T): T {
  return useStore(reviewStore, selector)
}

/** Restores the review open before a page refresh (cached results make it instant). */
export function restoreCurrentGame(storage: Pick<Storage, 'getItem'> | null = browserStorage('sessionStorage')): { game: ImportedGame; side: Color } | null {
  try {
    const raw = storage?.getItem(CURRENT_KEY)
    if (raw === null || raw === undefined) return null
    const parsed = JSON.parse(raw) as { game?: ImportedGame; side?: Color; owner?: string | null }
    // Opened by an account that is no longer signed in (a visitor's own review stays available).
    if ((parsed.owner ?? null) !== null && parsed.owner !== storageScope()) return null
    return parsed.game !== undefined && typeof parsed.game.pgn === 'string' ? { game: parsed.game, side: parsed.side ?? 'w' } : null
  } catch {
    return null
  }
}
