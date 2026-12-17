import { BookOpen, RotateCw } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { GameSnapshot } from '@/chess'
import { useI18n } from '@/i18n'
import { contentText, useContentCatalogs } from '@/i18n/content'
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
  const { m } = useI18n()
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
        <SmoothIcon icon={BookOpen} className="size-4 text-fg" /> {m.openingInfo.heading}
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
  const { m } = useI18n()
  if (state.status === 'loading') return <p className="mt-1 text-sm text-fg-subtle">{m.openingInfo.loading}</p>
  if (state.status === 'error') {
    return (
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-danger">
        {m.openingInfo.loadFailed}
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 text-fg-muted underline hover:text-fg">
          <SmoothIcon icon={RotateCw} className="size-3.5" /> {m.openingInfo.retry}
        </button>
      </p>
    )
  }
  const found = recognition.classification
  if (found === null) return <p className="mt-1 text-sm text-fg-muted">{m.openingInfo.noNamed}</p>
  const move = found.index === 0 ? null : snapshot.moves[found.index - 1]
  return (
    <p className="mt-1 text-sm">
      <span className="font-semibold" dir="ltr">{found.classification.name}</span>
      <span className="text-fg-subtle"> · {found.classification.eco}</span>
      {!found.isCurrent && move !== undefined && move !== null && (
        <span className="block text-xs text-fg-subtle">{m.openingInfo.lastNamed(move.san, Math.ceil(found.index / 2))}</span>
      )}
    </p>
  )
}

function RepertoireLine({ recognition, snapshot }: { recognition: OpeningRecognition; snapshot: GameSnapshot }) {
  const { m, locale } = useI18n()
  useContentCatalogs() // re-render when the opening content's translation arrives
  const result = recognition.repertoire
  if (result.status === 'not-in-repertoire') {
    return <p className="mt-1 text-xs text-fg-subtle">{m.openingInfo.notCovered}</p>
  }
  const content = contentText(locale, result.openingId)
  const openingName = content.openingName(result.openingName)
  if (result.status === 'left-repertoire') {
    const leaving = snapshot.moves[result.lastIndex]
    const last = result.lastMatch.mostSpecific
    return (
      <p className="mt-1 text-xs text-fg-muted">
        {m.openingInfo.left(openingName, leaving !== undefined ? leaving.san : null)}
        {last !== null && m.openingInfo.lastCovered(content.variationName(last))}.
      </p>
    )
  }
  if (result.isApproach) {
    const rootMoves = getRepertoire(result.openingId)?.opening.rootMoves
    return (
      <p className="mt-1 text-xs text-fg-muted">
        {m.openingInfo.canLead(openingName, rootMoves ?? null)}
      </p>
    )
  }
  const { match } = result
  const target = match.mostSpecific
  return (
    <div className="mt-1 text-xs text-fg-muted">
      <p>
        {m.openingInfo.inRepertoire(openingName)}{' '}
        {target !== null ? (
          <span className="font-semibold text-fg">{content.variationName(target)}</span>
        ) : match.ambiguous ? (
          <span>
            {m.openingInfo.sharedBy(
              match.variations
                .filter((v) => v.childIds.length === 0 || match.variations.every((o) => o.parentId !== v.id))
                .map((v) => content.variationName(v))
                .join(m.openingInfo.and),
            )}
          </span>
        ) : (
          <span>{openingName}</span>
        )}
        {result.transposed && <span className="text-warning">{m.openingInfo.transposed}</span>}
      </p>
      {result.endpointLines.length > 0 && (
        <p className="mt-0.5">{m.openingInfo.endpoint(content.endpointTitle(result.endpointLines[0]!))}</p>
      )}
      <Link
        to={explorerPath(result.openingId, target?.id ?? match.commonAncestor?.id ?? undefined)}
        className="mt-1 inline-block font-semibold text-fg hover:underline"
      >
        {m.openingInfo.openInExplorer}
      </Link>
    </div>
  )
}
