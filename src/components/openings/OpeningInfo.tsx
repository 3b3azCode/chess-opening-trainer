import { BookOpen, RotateCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { GameSnapshot } from '@/chess'
import type { Classifier } from '@/openings/classification/classifier'
import { loadClassifier } from '@/openings/classification/classifier'
import { recognizeOpening } from '@/openings/opening.matcher'
import type { OpeningRecognition } from '@/openings/opening.matcher'
import { getAllRepertoires, getRepertoire } from '@/openings/repertoire.registry'
import type { ChessStore } from '@/stores/chess.store'
import { explorerPath } from './labels'
import { recognitionInputOf } from './opening-view.utils'

type ClassifierState =
  | { status: 'loading' }
  | { status: 'ready'; classifier: Classifier }
  | { status: 'error'; message: string }

/**
 * Opening identification for a board: the lichess name of the position (any opening)
 * and its place in the curated repertoires. Recomputed for every displayed position, so
 * moves, undo/redo, navigation, restart and FEN/PGN imports are all covered.
 */
export function OpeningInfo({ store }: { store: StoreApi<ChessStore> }) {
  const snapshot = useStore(store, (state) => state.snapshot)
  const [classifierState, setClassifierState] = useState<ClassifierState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    loadClassifier().then(
      (classifier) => active && setClassifierState({ status: 'ready', classifier }),
      (error: unknown) =>
        active && setClassifierState({ status: 'error', message: error instanceof Error ? error.message : String(error) }),
    )
    return () => {
      active = false
    }
  }, [attempt])

  const classifier = classifierState.status === 'ready' ? classifierState.classifier : null
  const recognition = useMemo(
    () => recognizeOpening(recognitionInputOf(snapshot), getAllRepertoires(), classifier),
    [snapshot, classifier],
  )

  return (
    <section aria-labelledby="opening-info-heading" className="border-b border-line px-4 py-3" data-testid="opening-info">
      <h2 id="opening-info-heading" className="flex items-center gap-1.5 text-sm font-bold">
        <BookOpen className="size-4 text-fg-subtle" aria-hidden="true" /> Opening
      </h2>
      <ClassificationLine state={classifierState} recognition={recognition} snapshot={snapshot} onRetry={() => {
        setClassifierState({ status: 'loading' })
        setAttempt((value) => value + 1)
      }} />
      <RepertoireLine recognition={recognition} snapshot={snapshot} />
    </section>
  )
}

function ClassificationLine({
  state,
  recognition,
  snapshot,
  onRetry,
}: {
  state: ClassifierState
  recognition: OpeningRecognition
  snapshot: GameSnapshot
  onRetry: () => void
}) {
  if (state.status === 'loading') return <p className="mt-1 text-sm text-fg-subtle">Loading opening names…</p>
  if (state.status === 'error') {
    return (
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-danger">
        Opening names could not be loaded.
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 text-fg-muted underline hover:text-fg">
          <RotateCw className="size-3.5" aria-hidden="true" /> Retry
        </button>
      </p>
    )
  }
  const found = recognition.classification
  if (found === null) return <p className="mt-1 text-sm text-fg-muted">No named opening position yet.</p>
  const move = found.index === 0 ? null : snapshot.moves[found.index - 1]
  return (
    <p className="mt-1 text-sm">
      <span className="font-semibold">{found.classification.name}</span>
      <span className="text-fg-subtle"> · {found.classification.eco}</span>
      {!found.isCurrent && move !== undefined && move !== null && (
        <span className="block text-xs text-fg-subtle">Last named position after {move.san} (move {Math.ceil(found.index / 2)}).</span>
      )}
    </p>
  )
}

function RepertoireLine({ recognition, snapshot }: { recognition: OpeningRecognition; snapshot: GameSnapshot }) {
  const result = recognition.repertoire
  if (result.status === 'not-in-repertoire') {
    return <p className="mt-1 text-xs text-fg-subtle">Not covered by the opening repertoires.</p>
  }
  if (result.status === 'left-repertoire') {
    const leaving = snapshot.moves[result.lastIndex]
    const last = result.lastMatch.mostSpecific
    return (
      <p className="mt-1 text-xs text-fg-muted">
        Left the {result.openingName} repertoire{leaving !== undefined ? ` with ${leaving.san}` : ''}
        {last !== null && <> (last covered: {last.name})</>}.
      </p>
    )
  }
  if (result.isApproach) {
    const rootMoves = getRepertoire(result.openingId)?.opening.rootMoves
    return (
      <p className="mt-1 text-xs text-fg-muted">
        Can lead to the {result.openingName} repertoire{rootMoves !== undefined ? ` (it starts after ${rootMoves})` : ''}.
      </p>
    )
  }
  const { match } = result
  const target = match.mostSpecific
  return (
    <div className="mt-1 text-xs text-fg-muted">
      <p>
        In the {result.openingName} repertoire:{' '}
        {target !== null ? (
          <span className="font-semibold text-fg">{target.name}</span>
        ) : match.ambiguous ? (
          <span>shared by {match.variations.filter((v) => v.childIds.length === 0 || match.variations.every((o) => o.parentId !== v.id)).map((v) => v.name).join(' and ')}</span>
        ) : (
          <span>{result.openingName}</span>
        )}
        {result.transposed && <span className="text-warning"> (reached by transposition)</span>}
      </p>
      {result.endpointLines.length > 0 && (
        <p className="mt-0.5">Line endpoint: {result.endpointLines[0]!.endpoint.title}</p>
      )}
      <Link
        to={explorerPath(result.openingId, target?.id ?? match.commonAncestor?.id ?? undefined)}
        className="mt-1 inline-block font-semibold text-accent hover:underline"
      >
        Open in the explorer
      </Link>
    </div>
  )
}
