/**
 * React bridge for one training session.
 *
 * - Creates the TrainingSession, its chess store (moves go through session.attemptMove) and,
 *   when engine feedback is on, an EngineMoveClassifier on a LEASE of the app's single engine
 *   worker (free analysis pauses meanwhile; no second worker is created).
 * - Everything is created inside an effect and disposed in its cleanup, so StrictMode's double
 *   mount, restarts (new key) and leaving the route never leave timers, opponent moves or
 *   engine searches behind.
 * - Board annotations: owner "hint" (hints and Learn teaching arrow), owner "training"
 *   (rejected attempt arrow). User drawings and engine arrows are never touched.
 * - Finished practice / review sessions are saved to local session history (and saved again
 *   when late engine classifications arrive).
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { StoreApi } from 'zustand/vanilla'
import { loadClassifier } from '@/openings/classification/classifier'
import type { Classifier } from '@/openings/classification/classifier'
import { openingPositionKey } from '@/openings/position-key'
import { getRepertoire } from '@/openings/repertoire.registry'
import { saveSessionResult } from '@/storage/session-results'
import { useProgressStore } from '@/stores/progress.store'
import { recordUsageOnce } from '@/stores/usage'
import { createChessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'
import { engineStore } from '@/stores/engine.store'
import { ENGINE_PRIORITY, positionKey } from '@/engine'
import type { EngineClient } from '@/engine'
import type { Annotation } from '@/types/annotation.types'
import { EngineMoveClassifier } from '@/training/engine-classifier'
import { hintAnnotations } from '@/training/hint.service'
import { buildSessionResult } from '@/training/session-summary.service'
import { TrainingSession } from '@/training/training.session'
import type { TrainingConfig, TrainingState } from '@/training/training.types'

export interface TrainingController {
  readonly session: TrainingSession
  readonly store: StoreApi<ChessStore>
  /** True once the finished session was written to local session history. */
  readonly wasSaved: () => boolean
}

/** Annotations derived from the session state (pure, exported for tests). */
export function sessionAnnotations(state: TrainingState): { hint: Annotation[]; training: Annotation[] } {
  const hint = state.hint === null ? [] : hintAnnotations(state.hint.content)
  // Learn mode shows the recommended move as a teaching arrow (unless a hint already does).
  if (state.config.mode === 'learn' && state.decision !== null && hint.length === 0 && state.phase !== 'feedback') {
    const { from, to } = state.decision.recommended
    hint.push({ kind: 'arrow', owner: 'hint', from, to, color: 'green' })
  }
  const training: Annotation[] =
    state.rejected === null ? [] : [{ kind: 'arrow', owner: 'training', from: state.rejected.from, to: state.rejected.to, color: 'red' }]
  return { hint, training }
}

/**
 * Keeps a chess store in step with a session: board snapshot, hint / teaching marks (owner
 * "hint") and the rejected-attempt arrow (owner "training"). Returns the unsubscribe function.
 */
export function connectSession(
  session: TrainingSession,
  store: StoreApi<ChessStore>,
  onState?: (state: TrainingState) => void,
): () => void {
  let lastHint: Annotation[] = []
  let lastTraining: Annotation[] = []
  const apply = (state: TrainingState): void => {
    store.getState().sync()
    const { hint, training } = sessionAnnotations(state)
    if (!sameAnnotations(hint, lastHint)) {
      lastHint = hint
      store.getState().setAnnotations('hint', hint)
    }
    if (!sameAnnotations(training, lastTraining)) {
      lastTraining = training
      store.getState().setAnnotations('training', training)
    }
    onState?.(state)
  }
  const unsubscribe = session.subscribe(apply)
  apply(session.getState())
  return unsubscribe
}

let sharedBook: Classifier | null = null

export function useTrainingController(config: TrainingConfig | null, runKey: number): TrainingController | null {
  const [controller, setController] = useState<TrainingController | null>(null)

  useEffect(() => {
    if (config === null) {
      setController(null)
      return
    }
    const repertoire = getRepertoire(config.openingId)
    if (repertoire === null) return

    let client: EngineClient | null = null
    let classifier: EngineMoveClassifier | null = null
    if (config.engineFeedback) {
      client = engineStore.getState().client('training-classifier', ENGINE_PRIORITY.classify)
      classifier = new EngineMoveClassifier(client)
    }
    let book: Classifier | null = sharedBook
    let active = true
    if (book === null) {
      // Named opening positions (lichess dataset) refine "book move outside the selection".
      loadClassifier().then(
        (loaded) => {
          sharedBook = loaded
          if (active) book = loaded
        },
        () => undefined,
      )
    }

    const session = new TrainingSession(config, {
      repertoire,
      classifier,
      isBookPosition: (fen) => {
        const key = openingPositionKey(fen)
        return key !== null && book !== null && book.lookup(key) !== null
      },
    })
    const store = createChessStore(session.chess, { moveHandler: (move) => session.attemptMove(move) })
    store.getState().setOrientation(config.side)

    let savedSignature = ''
    let saved = false
    let lessonRecorded = false
    const unsubscribe = connectSession(session, store, (state) => {
      // Counted from the first answer, not only when the session is finished.
      if (state.attempts.length > 0 || state.phase === 'completed') recordUsageOnce(session, 'trainings')
      if (state.phase !== 'completed') return
      if (state.config.mode === 'learn') {
        // Learn shows the answers: it records the lines studied to the end, never a recall grade.
        if (lessonRecorded) return
        lessonRecorded = true
        const lineIds = [...new Set(state.rounds.filter((round) => round.end === 'endpoint').flatMap((round) => round.endpointLineIds))]
        useProgressStore.getState().recordLesson(state.config.openingId, lineIds)
        return
      }
      const signature = `${state.attempts.length}|${Object.values(state.attemptClassifications)
        .map((move) => move.engine.status)
        .join(',')}`
      if (signature === savedSignature) return
      savedSignature = signature
      const result = buildSessionResult(state, session.chess.exportPgn())
      saved = saveSessionResult(result) || saved
      // Long-term progress applies a session once (later re-saves only add engine classifications).
      useProgressStore.getState().recordSession(result)
    })
    // Stockfish is always on: follow the session board. "Show Best Moves" is a presentation
    // setting; it defaults to hidden in Practice modes (guided, drill, review) and never affects the engine itself.
    const engine = engineStore.getState()
    engine.setShowBestMoves(config.mode === 'learn')
    const disconnectEngine = engine.connect(store)
    // Visible recommendations on a position the trainee still has to answer make it assisted.
    const checkAssist = (): void => {
      const e = engineStore.getState()
      const s = session.getState()
      if (!e.showBestMoves || e.analysis === null || s.config.mode === 'learn') return
      if (s.decision === null || e.positionKey !== positionKeyOfSession(session)) return
      if ((e.analysis.lines[0]?.pvUci[0] ?? e.analysis.bestMove) == null) return
      session.markAssistedByEngine()
    }
    const unsubscribeAssist = engineStore.subscribe(checkAssist)
    const unsubscribeAssistSession = session.subscribe(checkAssist)
    session.start()
    setController({ session, store, wasSaved: () => saved })

    return () => {
      active = false
      unsubscribe()
      unsubscribeAssist()
      unsubscribeAssistSession()
      disconnectEngine()
      session.dispose()
      classifier?.dispose()
      client?.dispose()
    }
    // runKey restarts the session with the same configuration.
  }, [config, runKey])

  return controller
}

function positionKeyOfSession(session: TrainingSession): string {
  const snapshot = session.chess.getSnapshot()
  return positionKey({ startFen: snapshot.startFen, moves: snapshot.moves.slice(0, snapshot.cursor).map((move) => move.uci) })
}

/** Subscribes a component to the session state. */
export function useTrainingState(session: TrainingSession): TrainingState {
  return useSyncExternalStore(
    (listener) => session.subscribe(listener),
    () => session.getState(),
  )
}

function sameAnnotations(a: readonly Annotation[], b: readonly Annotation[]): boolean {
  if (a.length !== b.length) return false
  return a.every((item, index) => JSON.stringify(item) === JSON.stringify(b[index]))
}
