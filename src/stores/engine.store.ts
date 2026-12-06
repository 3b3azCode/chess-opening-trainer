/**
 * Engine store: bridges EngineService (framework-free) and the chess store for React.
 *
 * - Components never touch the worker or the service: they read this store and call its actions.
 * - The service is created lazily on the first enable() and then kept alive (one worker for the
 *   whole session; leaving the workspace only cancels searches, so the ~95 MB WASM is not
 *   downloaded again on return).
 * - Every displayed result must match the CURRENT position key and the LATEST search id;
 *   anything else is stale and dropped.
 * - Engine arrows live in the chess store under owner "engine", so user arrows are untouched.
 */
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'
import type { Color, GameSnapshot, Square } from '@/chess'
import { countLegalMoves, isSquare } from '@/chess'
import {
  createWorkerTransport,
  DEFAULT_ENGINE_CONFIG,
  depthFor,
  detectCapabilities,
  engineBuild,
  EngineService,
  planBuilds,
  positionKey,
} from '@/engine'
import type {
  AnalysisMode,
  AnalysisResult,
  AppliedOptions,
  EngineBuild,
  EngineConfig,
  EngineError,
  EngineStatus,
  SearchRequest,
} from '@/engine'
import type { ChessStore } from '@/stores/chess.store'

/** Game-over positions are judged by the rules (ChessService), not by the engine. */
export type TerminalEvaluation =
  | { readonly kind: 'checkmate'; readonly winner: Color }
  | { readonly kind: 'draw'; readonly reason: string }

export interface EngineStoreState {
  readonly enabled: boolean
  readonly status: EngineStatus
  readonly build: EngineBuild | null
  readonly engineName: string | null
  readonly applied: AppliedOptions | null
  readonly error: EngineError | null
  readonly fallbackReason: string | null
  readonly config: EngineConfig
  /** Key of the position currently shown on the board. */
  readonly positionKey: string | null
  /** Latest result for positionKey (never for another position). */
  readonly analysis: AnalysisResult | null
  readonly terminal: TerminalEvaluation | null
  /**
   * Owner that currently holds an exclusive lease on the shared engine service (for example
   * "training"). While leased, the free-analysis follower sends no searches, so training
   * move classification and free analysis can never supersede each other's searches.
   */
  readonly leasedBy: string | null
}

export interface EngineLease {
  readonly service: EngineService
  /** Ends the lease: cancels the owner's searches. Idempotent. */
  readonly release: () => void
}

export interface EngineStoreActions {
  enable: () => void
  disable: () => void
  /** Stops the running search; its result stays on screen. */
  stop: () => void
  /** Analyzes the current position again from scratch (ignores the cache). */
  restart: () => void
  setMode: (mode: AnalysisMode) => void
  setShowBestMoveArrow: (show: boolean) => void
  retry: () => void
  /** Starts following a chess store. Returns the disconnect function. */
  connect: (chess: StoreApi<ChessStore>) => () => void
  /**
   * Exclusive use of the shared engine service (one worker for the whole app). Free analysis is
   * paused (searches cancelled) until the lease is released. A new lease replaces an older one.
   */
  lease: (owner: string) => EngineLease
}

export type EngineStore = EngineStoreState & EngineStoreActions

export interface EngineStoreDeps {
  readonly createService: () => EngineService
  /** Debounce before analyzing a new position (ms). */
  readonly debounceMs?: number
  readonly cacheSize?: number
}

export function defaultEngineService(config: EngineConfig = DEFAULT_ENGINE_CONFIG): EngineService {
  return new EngineService({
    transportFactory: createWorkerTransport,
    planBuilds: () => {
      const plan = planBuilds(detectCapabilities())
      const builds = plan.ok
        ? plan.builds.map((id) => engineBuild(id, window.location.origin, import.meta.env.BASE_URL))
        : []
      return { plan, builds }
    },
    threads: config.threads,
    hashMb: config.hashMb,
    hardwareConcurrency: typeof navigator === 'undefined' ? undefined : navigator.hardwareConcurrency,
  })
}

function terminalOf(snapshot: GameSnapshot): TerminalEvaluation | null {
  const { status } = snapshot
  if (!status.isGameOver) return null
  if (status.status === 'checkmate' && status.winner !== undefined) return { kind: 'checkmate', winner: status.winner }
  if (status.status === 'stalemate') return { kind: 'draw', reason: 'Stalemate' }
  const reasons: Record<string, string> = {
    'insufficient-material': 'Insufficient material',
    'threefold-repetition': 'Threefold repetition',
    'fifty-move-rule': 'Fifty-move rule',
  }
  return { kind: 'draw', reason: reasons[status.drawReason ?? ''] ?? 'Draw' }
}

function snapshotKey(snapshot: GameSnapshot): string {
  return positionKey({ startFen: snapshot.startFen, moves: historyOf(snapshot) })
}

/** UCI moves from the start FEN to the DISPLAYED position (history prefix at the cursor). */
function historyOf(snapshot: GameSnapshot): string[] {
  return snapshot.moves.slice(0, snapshot.cursor).map((move) => move.uci)
}

function bestArrow(result: AnalysisResult | null): { from: Square; to: Square } | null {
  const move = result?.lines[0]?.pvUci[0] ?? result?.bestMove ?? null
  if (move === null || move === undefined) return null
  const from = move.slice(0, 2)
  const to = move.slice(2, 4)
  return isSquare(from) && isSquare(to) ? { from, to } : null
}

export function createEngineStore(deps: EngineStoreDeps): StoreApi<EngineStore> {
  const debounceMs = deps.debounceMs ?? 150
  const cacheSize = deps.cacheSize ?? 64

  return createStore<EngineStore>()((set, get) => {
    let service: EngineService | null = null
    let chess: StoreApi<ChessStore> | null = null
    let unsubscribeChess: (() => void) | null = null
    let debounceTimer: ReturnType<typeof setTimeout> | null = null
    let latestSearchId = -1
    let lastSnapshot: GameSnapshot | null = null
    /** Bounded LRU of finished results, keyed by build + MultiPV + position + history. */
    const cache = new Map<string, AnalysisResult>()

    const cacheKey = (key: string): string => `${get().build?.id ?? '?'}|${get().config.multiPv}|${key}`

    const remember = (result: AnalysisResult): void => {
      if (!result.complete || result.lines.length === 0) return
      const key = `${result.buildId}|${get().config.multiPv}|${result.positionKey}`
      const previous = cache.get(key)
      if (previous !== undefined && previous.depth > result.depth) return
      cache.delete(key)
      cache.set(key, result)
      while (cache.size > cacheSize) {
        const oldest = cache.keys().next().value
        if (oldest === undefined) break
        cache.delete(oldest)
      }
    }

    const syncArrow = (): void => {
      if (chess === null) return
      const { enabled, config, analysis } = get()
      const arrow = enabled && config.showBestMoveArrow ? bestArrow(analysis) : null
      const current = chess.getState().annotations.filter((a) => a.owner === 'engine')
      const same =
        arrow === null
          ? current.length === 0
          : current.length === 1 &&
            current[0]?.kind === 'arrow' &&
            current[0].from === arrow.from &&
            current[0].to === arrow.to
      if (same) return
      chess.getState().setAnnotations(
        'engine',
        arrow === null ? [] : [{ kind: 'arrow', owner: 'engine', from: arrow.from, to: arrow.to, color: 'blue' }],
      )
    }

    const ensureService = (): EngineService => {
      if (service !== null) return service
      const created = deps.createService()
      created.subscribe((event) => {
        if (event.type === 'state') {
          const { status, build, identity, applied, error, fallbackReason } = event.state
          set({ status, build, engineName: identity?.name ?? null, applied, error, fallbackReason })
          return
        }
        const { result } = event
        // Stale protection: only the latest search for the position on screen may be shown.
        if (result.searchId !== latestSearchId || result.positionKey !== get().positionKey) return
        remember(result)
        set({ analysis: result })
        syncArrow()
      })
      service = created
      const state = created.getState()
      set({ status: state.status })
      return created
    }

    let leaseToken = 0

    const requestAnalysis = (options: { force?: boolean } = {}): void => {
      const snapshot = lastSnapshot
      if (!get().enabled || snapshot === null || get().leasedBy !== null) return
      const engine = ensureService()
      const terminal = terminalOf(snapshot)
      if (terminal !== null) {
        engine.cancel()
        return
      }
      const depth = depthFor(get().config)
      const key = snapshotKey(snapshot)
      const cached = options.force === true ? undefined : cache.get(cacheKey(key))
      if (cached !== undefined) {
        set({ analysis: cached })
        syncArrow()
        if (cached.depth >= depth) {
          engine.cancel()
          return
        }
      }
      const request: SearchRequest = {
        position: {
          startFen: snapshot.startFen,
          moves: historyOf(snapshot),
          fen: snapshot.fen,
          legalMoveCount: legalMoveCountOf(snapshot),
        },
        limits: { depth, movetime: get().config.movetimeMs },
        multiPv: get().config.multiPv,
      }
      latestSearchId = engine.analyze(request)
    }

    const onPositionChange = (snapshot: GameSnapshot): void => {
      lastSnapshot = snapshot
      const key = snapshotKey(snapshot)
      const terminal = terminalOf(snapshot)
      if (key !== get().positionKey || terminal !== get().terminal) {
        // The old evaluation and engine arrow belong to another position: drop them at once.
        set({ positionKey: key, analysis: null, terminal })
        latestSearchId = -1
        syncArrow()
      }
      if (!get().enabled || get().leasedBy !== null) return
      service?.cancel()
      if (debounceTimer !== null) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => {
        debounceTimer = null
        requestAnalysis()
      }, debounceMs)
    }

    return {
      enabled: false,
      status: 'idle',
      build: null,
      engineName: null,
      applied: null,
      error: null,
      fallbackReason: null,
      config: DEFAULT_ENGINE_CONFIG,
      positionKey: null,
      analysis: null,
      terminal: null,
      leasedBy: null,

      enable: () => {
        if (get().enabled) return
        set({ enabled: true })
        ensureService()
        requestAnalysis()
      },
      disable: () => {
        if (!get().enabled) return
        if (debounceTimer !== null) clearTimeout(debounceTimer)
        debounceTimer = null
        latestSearchId = -1
        service?.cancel()
        set({ enabled: false, analysis: null })
        syncArrow()
      },
      stop: () => {
        service?.stop()
      },
      restart: () => {
        if (!get().enabled) return
        set({ analysis: null })
        syncArrow()
        requestAnalysis({ force: true })
      },
      setMode: (mode) => {
        if (get().config.mode === mode) return
        set((state) => ({ config: { ...state.config, mode } }))
        requestAnalysis()
      },
      setShowBestMoveArrow: (show) => {
        set((state) => ({ config: { ...state.config, showBestMoveArrow: show } }))
        syncArrow()
      },
      retry: () => {
        const engine = ensureService()
        void engine
          .retry()
          .then(() => requestAnalysis())
          .catch(() => undefined)
      },
      connect: (target) => {
        unsubscribeChess?.()
        chess = target
        let previous = target.getState().snapshot
        onPositionChange(previous)
        unsubscribeChess = target.subscribe((state) => {
          if (state.snapshot === previous) return
          previous = state.snapshot
          onPositionChange(state.snapshot)
        })
        return () => {
          unsubscribeChess?.()
          unsubscribeChess = null
          if (debounceTimer !== null) clearTimeout(debounceTimer)
          debounceTimer = null
          latestSearchId = -1
          service?.cancel()
          // Leave no engine arrow behind on a board we no longer follow.
          target.getState().clearAnnotations('engine')
          if (chess === target) chess = null
        }
      },
      lease: (owner) => {
        const engine = ensureService()
        if (debounceTimer !== null) clearTimeout(debounceTimer)
        debounceTimer = null
        latestSearchId = -1
        engine.cancel()
        const token = ++leaseToken
        set({ leasedBy: owner })
        let released = false
        return {
          service: engine,
          release: () => {
            if (released) return
            released = true
            if (token !== leaseToken) return // replaced by a newer lease
            engine.cancel()
            set({ leasedBy: null })
            requestAnalysis()
          },
        }
      },
    }
  })
}

/** Legal move count from the chess domain layer (the engine store never decides legality). */
function legalMoveCountOf(snapshot: GameSnapshot): number {
  return snapshot.status.isGameOver ? 0 : countLegalMoves(snapshot.fen)
}

/** App-wide engine store (one worker per session, created on first enable). */
export const engineStore = createEngineStore({ createService: () => defaultEngineService() })

export function useEngineStore<T>(selector: (state: EngineStore) => T): T {
  return useStore(engineStore, selector)
}
