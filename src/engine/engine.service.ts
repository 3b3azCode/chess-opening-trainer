/**
 * EngineService: owns ONE Stockfish worker (through an EngineTransport) and turns it into
 * a safe, serialized analysis service. Independent of React.
 *
 * Search serialization (the important part):
 * - UCI output carries no request ids. Lines are attributed to a search only because the
 *   engine runs one search at a time and we never send `go` while another search is alive.
 * - A new request while a search runs: send `stop` once, keep only the newest request as
 *   "pending", and IGNORE every info line until the old search's `bestmove` arrives. Only
 *   then is the pending search started. Results of a superseded search are discarded.
 * - Option changes (MultiPV, Threads, Hash) and `ucinewgame` are sent only between
 *   searches, followed by an `isready`/`readyok` barrier before `go`.
 * - If `bestmove` does not arrive within ENGINE_TIMEOUTS.stopMs after `stop`, the worker is
 *   terminated and recreated, and the pending request runs on the new worker.
 * - Output of a terminated worker is ignored (transport generations).
 */
import { STARTING_FEN, uciLineToSan } from '@/chess'
import type { Color } from '@/chess'
import { clampToOption, ENGINE_LIMITS, ENGINE_TIMEOUTS, resolveThreads } from './engine.config'
import type { BuildPlan } from './engine.assets'
import type {
  AnalysisPosition,
  AnalysisResult,
  AppliedOptions,
  CandidateLine,
  EngineBuild,
  EngineError,
  EngineErrorCode,
  EngineIdentity,
  EngineState,
  SearchRequest,
  UciInfo,
  UciMessage,
  UciOption,
  UciScore,
} from './engine.types'
import type { EngineTransport, TransportFactory } from './engine.transport'
import { toWhiteScore } from './score'
import { parseUciLine } from './uci.parser'

export type EngineEvent =
  | { readonly type: 'state'; readonly state: EngineState }
  | { readonly type: 'analysis'; readonly result: AnalysisResult }

export type EngineListener = (event: EngineEvent) => void

export interface EngineServiceOptions {
  readonly transportFactory: TransportFactory
  /** Resolves the ordered builds to try (see planBuilds). */
  readonly planBuilds: () => { plan: BuildPlan; builds: readonly EngineBuild[] }
  readonly threads?: number
  readonly hashMb?: number
  readonly hardwareConcurrency?: number
  readonly timeouts?: Partial<typeof ENGINE_TIMEOUTS>
  /** Minimum interval between intermediate analysis events of one search (ms). */
  readonly emitIntervalMs?: number
  /**
   * Clear the hash (`ucinewgame`) before every search. With one thread and a depth or node limit,
   * the same position then gets exactly the same evaluation, whatever was searched before.
   */
  readonly freshHashEachSearch?: boolean
}

export function positionKey(position: Pick<AnalysisPosition, 'startFen' | 'moves'>): string {
  return `${position.startFen}|${position.moves.join(' ')}`
}

class EngineFailure extends Error {
  readonly code: EngineErrorCode
  constructor(code: EngineErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

interface Waiter {
  readonly match: (message: UciMessage) => boolean
  readonly resolve: () => void
  readonly reject: (error: EngineFailure) => void
  readonly timer: ReturnType<typeof setTimeout>
}

interface RawLine {
  readonly multipv: number
  readonly depth: number
  readonly seldepth?: number
  readonly score: UciScore
  readonly pv: readonly string[]
  readonly nodes?: number
  readonly nps?: number
  readonly time?: number
}

interface ActiveSearch {
  readonly id: number
  readonly request: SearchRequest
  readonly key: string
  readonly turn: Color
  readonly expectedLines: number
  /** `go` has been sent: output from now on belongs to this search. */
  goSent: boolean
  /** `stop` has been sent; further info lines are ignored. */
  stopping: boolean
  /** Superseded by a newer request: its result must be discarded. */
  superseded: boolean
  workingDepth: number
  working: Map<number, RawLine>
  completed: readonly CandidateLine[]
  completedDepth: number
  lastStats: Pick<UciInfo, 'nodes' | 'nps' | 'time'>
  emitTimer: ReturnType<typeof setTimeout> | null
  searchTimer: ReturnType<typeof setTimeout> | null
  stopTimer: ReturnType<typeof setTimeout> | null
}

interface PendingSearch {
  readonly id: number
  readonly request: SearchRequest
}

function turnOf(fen: string): Color {
  return fen.split(/\s+/)[1] === 'b' ? 'b' : 'w'
}

const FULL_STRENGTH_OPTIONS: ReadonlyArray<{ name: string; value: (option: UciOption) => string }> = [
  // Never weaken the engine: these are the engine defaults, set explicitly when supported.
  { name: 'UCI_LimitStrength', value: () => 'false' },
  { name: 'Skill Level', value: (option) => String(option.max ?? 20) },
  { name: 'Ponder', value: () => 'false' },
]

export class EngineService {
  private readonly options: EngineServiceOptions
  private readonly timeouts: typeof ENGINE_TIMEOUTS
  private readonly listeners = new Set<EngineListener>()

  private state: EngineState = {
    status: 'idle',
    build: null,
    identity: null,
    applied: null,
    error: null,
    fallbackReason: null,
  }

  private transport: EngineTransport | null = null
  private generation = 0
  private waiters: Waiter[] = []
  private initPromise: Promise<void> | null = null

  private desiredThreads: number
  private desiredHashMb: number
  private optionsDirty = false
  private lastStartFen: string | null = null
  /** Elo limit currently set on the worker; null = full strength (the default after load). */
  private appliedElo: number | null = null

  private searchSeq = 0
  private current: ActiveSearch | null = null
  private pending: PendingSearch | null = null

  // Identity collected during a handshake.
  private idName = ''
  private idAuthor = ''
  private idOptions = new Map<string, UciOption>()

  constructor(options: EngineServiceOptions) {
    this.options = options
    this.timeouts = { ...ENGINE_TIMEOUTS, ...options.timeouts }
    this.desiredThreads = options.threads ?? 2
    this.desiredHashMb = options.hashMb ?? 64
  }

  // ------------------------------------------------------------ public API

  getState(): EngineState {
    return this.state
  }

  subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** Lazily loads the engine. Idempotent while loading or ready. */
  init(): Promise<void> {
    if (this.state.status === 'disposed') return Promise.reject(new EngineFailure('DISPOSED', 'Engine disposed.'))
    if (this.state.status === 'ready' || this.state.status === 'analyzing') return Promise.resolve()
    this.initPromise ??= this.start().finally(() => {
      this.initPromise = null
    })
    return this.initPromise
  }

  /** Re-creates the worker after an error. */
  retry(): Promise<void> {
    if (this.state.status === 'disposed') return Promise.reject(new EngineFailure('DISPOSED', 'Engine disposed.'))
    if (this.initPromise !== null) return this.initPromise
    this.teardownTransport()
    this.setState({ status: 'idle', error: null, fallbackReason: null, build: null, identity: null, applied: null })
    return this.init()
  }

  /**
   * Requests analysis of a position. The newest request always wins: an older running
   * search is stopped and its output discarded. Returns the internal search id.
   */
  analyze(request: SearchRequest): number {
    const id = ++this.searchSeq
    if (this.state.status === 'disposed') return id

    if (request.position.legalMoveCount === 0) {
      // Terminal position: nothing to search. Cancel whatever runs and report an empty result.
      this.pending = null
      this.cancelCurrent()
      this.emitTerminal(id, request)
      return id
    }

    this.pending = { id, request }
    if (this.state.status === 'idle') {
      void this.init().catch(() => undefined)
      return id
    }
    this.pump()
    return id
  }

  /** User stop: ends the running search (its result so far stays valid) and drops pending work. */
  stop(): void {
    this.pending = null
    const search = this.current
    if (search === null) return
    if (!search.goSent) {
      search.superseded = true
      return
    }
    this.requestStop(search)
  }

  /** Cancels running and pending searches; their results are discarded. */
  cancel(): void {
    this.pending = null
    this.cancelCurrent()
  }

  /** Changes Threads / Hash. Applied before the next search (never mid-search). */
  configure(options: { threads?: number; hashMb?: number }): void {
    if (options.threads !== undefined && options.threads !== this.desiredThreads) {
      this.desiredThreads = options.threads
      this.optionsDirty = true
    }
    if (options.hashMb !== undefined && options.hashMb !== this.desiredHashMb) {
      this.desiredHashMb = options.hashMb
      this.optionsDirty = true
    }
  }

  dispose(): void {
    if (this.state.status === 'disposed') return
    this.pending = null
    if (this.current !== null) this.clearSearchTimers(this.current)
    this.current = null
    this.teardownTransport()
    this.setState({ status: 'disposed' })
    this.listeners.clear()
  }

  // ------------------------------------------------------------ lifecycle

  private async start(): Promise<void> {
    const { plan, builds } = this.options.planBuilds()
    if (!plan.ok || builds.length === 0) {
      const reason = plan.ok ? 'No engine build available.' : plan.reason
      this.fail('UNSUPPORTED', reason)
      throw new EngineFailure('UNSUPPORTED', reason)
    }

    let fallbackReason = plan.reason
    let lastError: EngineFailure | null = null
    for (const [index, build] of builds.entries()) {
      try {
        await this.boot(build, fallbackReason)
        return
      } catch (error) {
        if (this.state.status === 'disposed') throw error
        lastError = toFailure(error)
        this.teardownTransport()
        const next = builds[index + 1]
        if (next !== undefined) {
          fallbackReason = `${build.label} failed to start (${lastError.message}). Using ${next.label}.`
        }
      }
    }
    const failure = lastError ?? new EngineFailure('LOAD_FAILED', 'Engine failed to start.')
    this.fail(failure.code, failure.message)
    throw failure
  }

  private async boot(build: EngineBuild, fallbackReason: string | null): Promise<void> {
    this.setState({ status: 'loading', build, error: null, fallbackReason, identity: null, applied: null })
    this.idName = ''
    this.idAuthor = ''
    this.idOptions = new Map()
    this.lastStartFen = null

    const generation = ++this.generation
    let transport: EngineTransport
    try {
      transport = await this.options.transportFactory(build, {
        onLine: (line) => {
          if (generation === this.generation) this.handleLine(line)
        },
        onError: (message) => {
          if (generation === this.generation) this.handleTransportError(message)
        },
      })
    } catch (error) {
      throw new EngineFailure('LOAD_FAILED', toFailure(error).message)
    }
    if (generation !== this.generation || this.state.status === 'disposed') {
      transport.terminate()
      throw new EngineFailure('DISPOSED', 'Engine load was cancelled.')
    }
    this.transport = transport

    const uciok = this.waitFor((m) => m.type === 'uciok', this.timeouts.handshakeMs, 'HANDSHAKE_TIMEOUT')
    this.send('uci')
    await uciok

    const identity: EngineIdentity = { name: this.idName || build.label, author: this.idAuthor, options: this.idOptions }
    const applied = this.applyOptions(build, 3)
    for (const { name, value } of FULL_STRENGTH_OPTIONS) {
      const option = identity.options.get(name)
      if (option !== undefined) this.send(`setoption name ${name} value ${value(option)}`)
    }
    this.appliedElo = null
    await this.barrier()

    this.setState({ status: 'ready', identity, applied })
    this.pump()
  }

  /** Sends Threads / Hash / MultiPV (only those the engine advertises) and returns what was applied. */
  private applyOptions(build: EngineBuild, multiPv: number): AppliedOptions {
    const options = this.idOptions
    const threadsOption = options.get('Threads')
    const hashOption = options.get('Hash')
    const multiPvOption = options.get('MultiPV')

    const threads =
      threadsOption !== undefined && build.threaded
        ? clampToOption(
            resolveThreads(this.desiredThreads, this.options.hardwareConcurrency, true),
            ENGINE_LIMITS.minThreads,
            ENGINE_LIMITS.maxThreads,
            threadsOption,
          )
        : 1
    const hashMb =
      hashOption !== undefined
        ? clampToOption(this.desiredHashMb, ENGINE_LIMITS.minHashMb, ENGINE_LIMITS.maxHashMb, hashOption)
        : 0
    const pv =
      multiPvOption !== undefined
        ? clampToOption(multiPv, ENGINE_LIMITS.minMultiPv, ENGINE_LIMITS.maxMultiPv, multiPvOption)
        : 1

    if (threadsOption !== undefined && build.threaded) this.send(`setoption name Threads value ${threads}`)
    if (hashOption !== undefined) this.send(`setoption name Hash value ${hashMb}`)
    if (multiPvOption !== undefined) this.send(`setoption name MultiPV value ${pv}`)
    this.optionsDirty = false
    return { threads, hashMb, multiPv: pv }
  }

  /**
   * Switches Stockfish's own strength limit on (clamped to the advertised UCI_Elo range) or back
   * off. Returns true when a command was sent. Engines without the options always play at full
   * strength.
   */
  private applyStrength(elo: number | null): boolean {
    const limit = this.idOptions.get('UCI_LimitStrength')
    const eloOption = this.idOptions.get('UCI_Elo')
    const target =
      elo === null || limit === undefined || eloOption === undefined
        ? null
        : Math.round(Math.min(eloOption.max ?? elo, Math.max(eloOption.min ?? elo, elo)))
    if (target === this.appliedElo) return false
    if (target === null) {
      if (limit !== undefined) this.send('setoption name UCI_LimitStrength value false')
    } else {
      this.send('setoption name UCI_LimitStrength value true')
      this.send(`setoption name UCI_Elo value ${target}`)
    }
    this.appliedElo = target
    return true
  }

  private barrier(): Promise<void> {
    const ready = this.waitFor((m) => m.type === 'readyok', this.timeouts.readyMs, 'READY_TIMEOUT')
    this.send('isready')
    return ready
  }

  // ------------------------------------------------------------ search scheduling

  private pump(): void {
    if (this.state.status !== 'ready' && this.state.status !== 'analyzing') return
    const search = this.current
    if (search !== null) {
      if (this.pending !== null) {
        search.superseded = true
        if (search.goSent) this.requestStop(search)
      }
      return
    }
    const next = this.pending
    if (next === null) return
    this.pending = null
    void this.runSearch(next)
  }

  private async runSearch(next: PendingSearch): Promise<void> {
    const { request } = next
    const multiPv = clampToOption(request.multiPv, ENGINE_LIMITS.minMultiPv, ENGINE_LIMITS.maxMultiPv, this.idOptions.get('MultiPV'))
    const search: ActiveSearch = {
      id: next.id,
      request,
      key: positionKey(request.position),
      turn: turnOf(request.position.fen),
      expectedLines: Math.max(
        1,
        Math.min(multiPv, request.searchMoves?.length ?? request.position.legalMoveCount, request.position.legalMoveCount),
      ),
      goSent: false,
      stopping: false,
      superseded: false,
      workingDepth: 0,
      working: new Map(),
      completed: [],
      completedDepth: 0,
      lastStats: {},
      emitTimer: null,
      searchTimer: null,
      stopTimer: null,
    }
    this.current = search
    this.setState({ status: 'analyzing' })

    try {
      const build = this.state.build
      const applied = this.state.applied
      let needsBarrier = false
      if (this.options.freshHashEachSearch === true || this.lastStartFen !== request.position.startFen) {
        this.send('ucinewgame')
        this.lastStartFen = request.position.startFen
        needsBarrier = true
      }
      if (build !== null && (this.optionsDirty || applied === null || applied.multiPv !== multiPv)) {
        this.setState({ applied: this.applyOptions(build, multiPv) })
        needsBarrier = true
      }
      if (this.applyStrength(request.limitElo ?? null)) needsBarrier = true
      if (needsBarrier) await this.barrier()
    } catch (error) {
      // A crash or worker replacement already handled this search: nothing more to do.
      if (this.current !== search) return
      this.current = null
      this.handleFatal(toFailure(error))
      return
    }

    if (this.current !== search) return
    if (search.superseded) {
      // Cancelled before `go`: the engine never started this search.
      this.finishSearch(search)
      return
    }

    this.send(positionCommand(request.position))
    this.send(goCommand(request))
    search.goSent = true
    search.searchTimer = setTimeout(() => {
      // Unresponsive or too long: ask for a result; the stop timer replaces the worker if needed.
      this.requestStop(search)
    }, this.timeouts.searchMs)
  }

  private requestStop(search: ActiveSearch): void {
    if (search.stopping || !search.goSent) return
    search.stopping = true
    this.send('stop')
    search.stopTimer = setTimeout(() => {
      if (this.current === search) void this.recover('STOP_TIMEOUT', 'The engine did not stop in time.')
    }, this.timeouts.stopMs)
  }

  private cancelCurrent(): void {
    const search = this.current
    if (search === null) return
    search.superseded = true
    if (search.goSent) this.requestStop(search)
  }

  private finishSearch(search: ActiveSearch): void {
    this.clearSearchTimers(search)
    if (this.current === search) this.current = null
    if (this.state.status === 'analyzing') this.setState({ status: 'ready' })
    this.pump()
  }

  private clearSearchTimers(search: ActiveSearch): void {
    for (const timer of [search.emitTimer, search.searchTimer, search.stopTimer]) {
      if (timer !== null) clearTimeout(timer)
    }
    search.emitTimer = null
    search.searchTimer = null
    search.stopTimer = null
  }

  /** Replaces an unresponsive worker; the pending request (if any) runs on the new one. */
  private async recover(code: EngineErrorCode, message: string): Promise<void> {
    const build = this.state.build
    if (this.current !== null) this.clearSearchTimers(this.current)
    this.current = null
    this.teardownTransport()
    if (build === null) {
      this.fail(code, message)
      return
    }
    try {
      await this.boot(build, this.state.fallbackReason)
    } catch (error) {
      const failure = toFailure(error)
      this.teardownTransport()
      this.fail(failure.code, `${message} Restart failed: ${failure.message}`)
    }
  }

  // ------------------------------------------------------------ engine output

  private handleLine(line: string): void {
    const message = parseUciLine(line)

    for (const waiter of [...this.waiters]) {
      if (waiter.match(message)) {
        clearTimeout(waiter.timer)
        this.waiters = this.waiters.filter((item) => item !== waiter)
        waiter.resolve()
      }
    }

    switch (message.type) {
      case 'id':
        if (message.field === 'name') this.idName = message.value
        else this.idAuthor = message.value
        return
      case 'option':
        this.idOptions.set(message.option.name, message.option)
        return
      case 'info':
        this.handleInfo(message.info)
        return
      case 'bestmove':
        this.handleBestMove(message.move, message.ponder)
        return
      default:
        return
    }
  }

  private handleInfo(info: UciInfo): void {
    const search = this.current
    // Only the live, not-yet-stopped search may consume output.
    if (search === null || !search.goSent || search.stopping) return

    if (info.nodes !== undefined || info.nps !== undefined || info.time !== undefined) {
      search.lastStats = { nodes: info.nodes, nps: info.nps, time: info.time }
    }
    const { depth, score, pv } = info
    if (depth === undefined || score === undefined || pv === undefined || pv.length === 0) return
    if (score.bound !== undefined) return // provisional aspiration-window score
    const multipv = info.multipv ?? 1
    if (multipv < 1 || multipv > search.expectedLines) return
    if (depth < search.workingDepth) return
    if (depth > search.workingDepth) {
      search.workingDepth = depth
      search.working = new Map()
    }
    search.working.set(multipv, {
      multipv,
      depth,
      seldepth: info.seldepth,
      score,
      pv,
      nodes: info.nodes,
      nps: info.nps,
      time: info.time,
    })
    if (search.working.size === search.expectedLines) {
      search.completed = this.toCandidates(search, [...search.working.values()])
      search.completedDepth = depth
      this.scheduleEmit(search)
    }
  }

  private handleBestMove(move: string | null, ponder: string | null): void {
    const search = this.current
    if (search === null || !search.goSent) return // stray output: not ours
    this.clearSearchTimers(search)
    if (!search.superseded) this.emitResult(search, true, move, ponder)
    this.finishSearch(search)
  }

  private toCandidates(search: ActiveSearch, raw: readonly RawLine[]): readonly CandidateLine[] {
    const fen = search.request.position.fen
    return [...raw]
      .sort((a, b) => a.multipv - b.multipv)
      .map((line) => {
        const converted = uciLineToSan(fen, line.pv)
        return {
          multipv: line.multipv,
          depth: line.depth,
          seldepth: line.seldepth,
          score: toWhiteScore(line.score, search.turn),
          rawScore: line.score,
          pvUci: converted.uci,
          pvSan: converted.san,
          nodes: line.nodes,
          nps: line.nps,
          timeMs: line.time,
        }
      })
      .filter((line) => line.pvUci.length > 0)
  }

  private scheduleEmit(search: ActiveSearch): void {
    if (search.emitTimer !== null) return
    search.emitTimer = setTimeout(() => {
      search.emitTimer = null
      if (this.current === search && !search.superseded && !search.stopping) this.emitResult(search, false, null, null)
    }, this.options.emitIntervalMs ?? 150)
  }

  private emitResult(search: ActiveSearch, complete: boolean, bestMove: string | null, ponder: string | null): void {
    const { position, limits } = search.request
    const stats = search.lastStats
    const result: AnalysisResult = {
      searchId: search.id,
      positionKey: search.key,
      fen: position.fen,
      turn: search.turn,
      buildId: this.state.build?.id ?? 'stockfish-19-full-st',
      engineName: this.state.identity?.name ?? '',
      depth: search.completedDepth,
      targetDepth: limits.depth,
      multiPv: search.expectedLines,
      lines: search.completed,
      bestMove: complete ? bestMove : (search.completed[0]?.pvUci[0] ?? null),
      ponder: complete ? ponder : null,
      complete,
      nodes: stats.nodes,
      nps: stats.nps,
      timeMs: stats.time,
    }
    this.emit({ type: 'analysis', result })
  }

  private emitTerminal(id: number, request: SearchRequest): void {
    const result: AnalysisResult = {
      searchId: id,
      positionKey: positionKey(request.position),
      fen: request.position.fen,
      turn: turnOf(request.position.fen),
      buildId: this.state.build?.id ?? 'stockfish-19-full-st',
      engineName: this.state.identity?.name ?? '',
      depth: 0,
      targetDepth: request.limits.depth,
      multiPv: 0,
      lines: [],
      bestMove: null,
      ponder: null,
      complete: true,
    }
    this.emit({ type: 'analysis', result })
  }

  // ------------------------------------------------------------ errors and plumbing

  private handleTransportError(message: string): void {
    if (this.state.status === 'loading') {
      this.rejectWaiters(new EngineFailure('LOAD_FAILED', message))
      return
    }
    this.handleFatal(new EngineFailure('WORKER_CRASHED', message))
  }

  private handleFatal(failure: EngineFailure): void {
    if (this.state.status === 'disposed') return
    if (this.current !== null) this.clearSearchTimers(this.current)
    this.current = null
    this.teardownTransport()
    this.fail(failure.code, failure.message)
  }

  private fail(code: EngineErrorCode, message: string): void {
    const error: EngineError = { code, message }
    this.setState({ status: 'error', error })
  }

  private waitFor(match: (message: UciMessage) => boolean, timeoutMs: number, code: EngineErrorCode): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((item) => item !== waiter)
        reject(new EngineFailure(code, `No response from the engine within ${Math.round(timeoutMs / 1000)} s.`))
      }, timeoutMs)
      const waiter: Waiter = { match, resolve, reject, timer }
      this.waiters.push(waiter)
    })
  }

  private rejectWaiters(failure: EngineFailure): void {
    const waiters = this.waiters
    this.waiters = []
    for (const waiter of waiters) {
      clearTimeout(waiter.timer)
      waiter.reject(failure)
    }
  }

  private teardownTransport(): void {
    this.generation += 1
    this.rejectWaiters(new EngineFailure('DISPOSED', 'Engine worker was stopped.'))
    if (this.transport !== null) {
      try {
        this.transport.send('quit')
      } catch {
        // ignore: the worker is being terminated anyway
      }
      this.transport.terminate()
    }
    this.transport = null
  }

  private send(command: string): void {
    this.transport?.send(command)
  }

  private setState(patch: Partial<EngineState>): void {
    this.state = { ...this.state, ...patch }
    this.emit({ type: 'state', state: this.state })
  }

  private emit(event: EngineEvent): void {
    for (const listener of [...this.listeners]) listener(event)
  }
}

function toFailure(error: unknown): EngineFailure {
  if (error instanceof EngineFailure) return error
  return new EngineFailure('LOAD_FAILED', error instanceof Error ? error.message : String(error))
}

/** `position startpos|fen <fen> [moves ...]`; moves are validated UCI from the chess domain. */
export function positionCommand(position: Pick<AnalysisPosition, 'startFen' | 'moves'>): string {
  const base = position.startFen === STARTING_FEN ? 'position startpos' : `position fen ${position.startFen}`
  return position.moves.length > 0 ? `${base} moves ${position.moves.join(' ')}` : base
}

export function goCommand(request: SearchRequest): string {
  const parts = ['go']
  if (request.limits.depth !== undefined) parts.push('depth', String(request.limits.depth))
  if (request.limits.movetime !== undefined) parts.push('movetime', String(request.limits.movetime))
  if (request.limits.nodes !== undefined) parts.push('nodes', String(Math.round(request.limits.nodes)))
  if (parts.length === 1) parts.push('depth', '16')
  // Only syntactically valid UCI moves are forwarded (they come from the chess domain layer).
  const searchMoves = (request.searchMoves ?? []).filter((move) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))
  if (searchMoves.length > 0) parts.push('searchmoves', ...searchMoves)
  return parts.join(' ')
}
