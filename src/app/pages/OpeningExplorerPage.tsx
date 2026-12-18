import { resumeStore } from '@/stores/resume.store'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useStore } from 'zustand'
import { ExplorerPanel } from '@/components/openings/ExplorerPanel'
import { BoardNavBar } from '@/components/workspace/BoardNavBar'
import { resolveLine } from '@/components/openings/opening-view.utils'
import { ChessWorkspace } from '@/components/workspace/ChessWorkspace'
import { isSquare } from '@/chess'
import { ChessService } from '@/chess'
import { useBoardShortcuts } from '@/hooks/useBoardShortcuts'
import { useViewedOpening } from '@/hooks/useViewedOpening'
import { getRepertoire } from '@/openings/repertoire.registry'
import type { RepertoireService } from '@/openings/repertoire.service'
import { createChessStore } from '@/stores/chess.store'
import type { Annotation } from '@/types/annotation.types'

/**
 * /openings/:openingId/explore?variation=…&line=…
 *
 * Read-only exploration of the repertoire. The board runs on its OWN chess store (never the
 * practice board's), loaded with the selected line; navigation moves through that line.
 */
export function OpeningExplorerPage() {
  const { openingId = '' } = useParams()
  const repertoire = getRepertoire(openingId)
  if (repertoire === null) return <Navigate to="/openings" replace />
  return <Explorer key={repertoire.opening.id} repertoire={repertoire} />
}

function Explorer({ repertoire }: { repertoire: RepertoireService }) {
  const [params, setParams] = useSearchParams()
  const [store] = useState(() => {
    const created = createChessStore(new ChessService())
    // The repertoire side sits at the bottom (Black openings are studied from Black's side).
    created.getState().setOrientation(repertoire.opening.trainingSide)
    return created
  })
  useBoardShortcuts(store)
  useViewedOpening(repertoire.opening.id)

  const requestedVariation = params.get('variation')
  const variation =
    (requestedVariation === null ? null : repertoire.getVariation(requestedVariation)) ?? repertoire.getRootVariations()[0]!
  const line = resolveLine(repertoire, variation.id, params.get('line'))

  // Where to place the cursor after the next line load (set by continuation clicks, and on the first
  // load by `?ply=`, which Resume uses to return to the exact move).
  const requestedPly = Number(params.get('ply'))
  const pendingCursor = useRef<number | null>(Number.isInteger(requestedPly) && requestedPly > 0 ? requestedPly : null)

  useEffect(() => {
    if (line === null) return
    const state = store.getState()
    state.loadFen(repertoire.opening.startFen)
    for (const ply of line.plies) {
      const from = ply.uci.slice(0, 2)
      const to = ply.uci.slice(2, 4)
      if (!isSquare(from) || !isSquare(to)) break
      const attempt = store.getState().tryMove(from, to)
      if (attempt === 'promotion-pending') store.getState().confirmPromotion(ply.uci.charAt(4) as 'q' | 'r' | 'b' | 'n')
      else if (attempt !== 'moved') break
    }
    const lineVariation = repertoire.getVariation(line.variationId)
    const target = Math.min(pendingCursor.current ?? lineVariation?.startPly ?? 0, line.plies.length)
    pendingCursor.current = null
    store.getState().goTo(target)
  }, [line, repertoire, store])

  const cursor = useStore(store, (state) => state.snapshot.cursor)
  // Resume point: this opening was last studied here (variation, line, move).
  useEffect(() => {
    if (line === null) return
    resumeStore.getState().record(repertoire.opening.id, { variationId: variation.id, lineId: line.id, stage: 'learn', ply: cursor })
  }, [repertoire, variation.id, line, cursor])
  const currentPly = line !== null && cursor > 0 ? (line.plies[cursor - 1] ?? null) : null
  const note = currentPly === null || line === null ? null : repertoire.getNote(currentPly.edgeId, line.variationId)

  // The current move's teaching arrows / squares go to the "hint" layer; user drawings stay.
  const hintAnnotations = useMemo<readonly Annotation[]>(() => {
    if (note === null) return []
    const arrows: Annotation[] = note.arrows.flatMap((arrow) =>
      isSquare(arrow.from) && isSquare(arrow.to)
        ? [{ kind: 'arrow' as const, owner: 'hint' as const, from: arrow.from, to: arrow.to, color: arrow.color }]
        : [],
    )
    const squares: Annotation[] = note.squares.flatMap((mark) =>
      isSquare(mark.square) ? [{ kind: 'square' as const, owner: 'hint' as const, square: mark.square, color: mark.color }] : [],
    )
    return [...arrows, ...squares]
  }, [note])
  useEffect(() => {
    store.getState().setAnnotations('hint', hintAnnotations)
  }, [hintAnnotations, store])

  const selectVariation = (variationId: string): void => {
    setParams({ variation: variationId })
  }
  const selectLine = (lineId: string, variationId: string, cursorAfterLoad?: number): void => {
    if (cursorAfterLoad !== undefined) pendingCursor.current = cursorAfterLoad
    if (line !== null && lineId === line.id && cursorAfterLoad !== undefined) {
      store.getState().goTo(cursorAfterLoad)
      pendingCursor.current = null
      return
    }
    setParams({ variation: variationId, line: lineId })
  }

  return (
    <ChessWorkspace
      store={store}
      boardInteractive={false}
      mobileControls={<BoardNavBar store={store} />}
      swipeNavigation
      panel={
        <ExplorerPanel
          repertoire={repertoire}
          store={store}
          variation={variation}
          line={line}
          currentPly={currentPly}
          note={note}
          onSelectVariation={selectVariation}
          onSelectLine={selectLine}
        />
      }
    />
  )
}
