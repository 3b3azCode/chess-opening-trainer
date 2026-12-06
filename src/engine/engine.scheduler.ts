/**
 * EngineScheduler: shares ONE EngineService (one Stockfish worker) between several consumers
 * with priorities, so live analysis, move classification and full-game review never send
 * overlapping UCI searches and never need a second heavyweight worker.
 *
 * - Each consumer gets a client (`scheduler.client(name, priority)`) with the same small
 *   interface as EngineService (`analyze`, `cancel`, `stop`, `subscribe`, `getState`). A client
 *   holds at most one request: a newer request of the same client replaces its older one.
 * - One search runs at a time. When it completes (bestmove), the pending request with the
 *   highest priority starts next (ties: oldest first).
 * - A request with a HIGHER priority than the running one preempts it: the running search is
 *   cancelled and its request goes back to the queue (restarted later from scratch, so its
 *   result is never a mix of two searches).
 * - Results are delivered only to the owning client, with the client's own search id, and only
 *   for the request that is still current for that client (stale protection).
 * - Engine state events (loading, ready, error, ...) are broadcast to every client.
 */
import type { EngineEvent, EngineService } from './engine.service'
import { positionKey } from './engine.service'
import type { AnalysisResult, EngineState, SearchRequest } from './engine.types'

/** Higher runs first. */
export const ENGINE_PRIORITY = {
  /** Background full-game review. */
  review: 1,
  /** The position on screen. */
  live: 2,
  /** Move classification of a just-committed move (short, must not be starved by live analysis). */
  classify: 3,
} as const

export interface EngineClient {
  readonly name: string
  readonly priority: number
  /** Queues a search; returns this client's search id. Replaces the client's previous request. */
  analyze(request: SearchRequest): number
  /** Drops this client's request (running or queued). */
  cancel(): void
  /** Ends this client's running search early (its result so far is final). */
  stop(): void
  subscribe(listener: (event: EngineEvent) => void): () => void
  getState(): EngineState
  /** Unsubscribes everything and cancels the request. */
  dispose(): void
}

/** The subset of EngineService the scheduler needs (mockable). */
export type SchedulableEngine = Pick<EngineService, 'analyze' | 'cancel' | 'stop' | 'subscribe' | 'getState'>

interface Job {
  readonly client: ClientImpl
  readonly clientSearchId: number
  readonly request: SearchRequest
  readonly key: string
  readonly seq: number
}

interface Running {
  readonly job: Job
  /** null while the service call is in progress (a terminal position answers synchronously). */
  serviceId: number | null
}

class ClientImpl implements EngineClient {
  readonly listeners = new Set<(event: EngineEvent) => void>()
  searchSeq = 0
  /** Search id of the client's current request (results of older ones are dropped). */
  currentId = -1
  disposed = false

  constructor(
    readonly name: string,
    readonly priority: number,
    private readonly scheduler: EngineScheduler,
  ) {}

  analyze(request: SearchRequest): number {
    const id = ++this.searchSeq
    if (this.disposed) return id
    this.currentId = id
    this.scheduler.submit(this, id, request)
    return id
  }

  cancel(): void {
    this.currentId = -1
    this.scheduler.drop(this)
  }

  stop(): void {
    this.scheduler.stopFor(this)
  }

  subscribe(listener: (event: EngineEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState(): EngineState {
    return this.scheduler.engine.getState()
  }

  dispose(): void {
    this.cancel()
    this.disposed = true
    this.listeners.clear()
    this.scheduler.forget(this)
  }

  emit(event: EngineEvent): void {
    for (const listener of [...this.listeners]) listener(event)
  }
}

export class EngineScheduler {
  private readonly clients = new Set<ClientImpl>()
  private queue: Job[] = []
  private running: Running | null = null
  private seq = 0

  constructor(readonly engine: SchedulableEngine) {
    engine.subscribe((event) => this.onEvent(event))
  }

  client(name: string, priority: number): EngineClient {
    const client = new ClientImpl(name, priority, this)
    this.clients.add(client)
    return client
  }

  /** Requests waiting or running (for tests and diagnostics). */
  get load(): { running: string | null; queued: readonly string[] } {
    return { running: this.running?.job.client.name ?? null, queued: this.queue.map((job) => job.client.name) }
  }

  // ------------------------------------------------------------- client callbacks

  submit(client: ClientImpl, clientSearchId: number, request: SearchRequest): void {
    this.queue = this.queue.filter((job) => job.client !== client)
    const job: Job = { client, clientSearchId, request, key: positionKey(request.position), seq: ++this.seq }
    const running = this.running
    if (running !== null && running.job.client === client) {
      // Same client, newer request: the running search is obsolete.
      this.running = null
      this.engine.cancel()
    } else if (running !== null && client.priority > running.job.client.priority) {
      // Preempt: the lower-priority search restarts later.
      this.running = null
      this.engine.cancel()
      this.queue.push(running.job)
    }
    this.queue.push(job)
    this.pump()
  }

  drop(client: ClientImpl): void {
    this.queue = this.queue.filter((job) => job.client !== client)
    if (this.running?.job.client === client) {
      this.running = null
      this.engine.cancel()
      this.pump()
    }
  }

  stopFor(client: ClientImpl): void {
    if (this.running?.job.client === client) this.engine.stop()
  }

  forget(client: ClientImpl): void {
    this.clients.delete(client)
  }

  // ------------------------------------------------------------- scheduling

  private pump(): void {
    if (this.running !== null) return
    const next = this.pickNext()
    if (next === null) return
    this.queue = this.queue.filter((job) => job !== next)
    const running: Running = { job: next, serviceId: null }
    this.running = running
    const id = this.engine.analyze(next.request)
    // A synchronous (terminal) answer may already have finished this job.
    if (this.running === running) running.serviceId = id
  }

  private pickNext(): Job | null {
    let best: Job | null = null
    for (const job of this.queue) {
      if (best === null || job.client.priority > best.client.priority || (job.client.priority === best.client.priority && job.seq < best.seq)) {
        best = job
      }
    }
    return best
  }

  private onEvent(event: EngineEvent): void {
    if (event.type === 'state') {
      for (const client of [...this.clients]) client.emit(event)
      if (event.state.status === 'error' || event.state.status === 'disposed') {
        // The search died with the worker; requests stay queued for a retry.
        if (this.running !== null) {
          this.queue.push(this.running.job)
          this.running = null
        }
      } else if (event.state.status === 'ready') {
        this.pump()
      }
      return
    }
    const running = this.running
    if (running === null) return
    const { result } = event
    const matches = running.serviceId === null ? result.positionKey === running.job.key : result.searchId === running.serviceId
    if (!matches) return
    const { job } = running
    if (job.client.currentId === job.clientSearchId && !job.client.disposed) {
      const routed: AnalysisResult = { ...result, searchId: job.clientSearchId }
      job.client.emit({ type: 'analysis', result: routed })
    }
    if (result.complete) {
      this.running = null
      this.pump()
    }
  }
}
