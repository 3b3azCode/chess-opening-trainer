/**
 * Live preview of the board settings: the app's real ChessBoard on its own store, set up in the
 * Italian Game with one of each annotation color and a selected piece.
 */
import { RotateCcw } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useEffect, useState } from 'react'
import { ChessBoard } from '@/components/board/ChessBoard'
import { useI18n } from '@/i18n'
import { useAnnotationStyle } from '@/stores/annotation-style.store'
import { createChessStore } from '@/stores/chess.store'
import type { ChessStore } from '@/stores/chess.store'

function drawSamples(state: ChessStore): void {
  state.clearAnnotations('user')
  state.toggleUserArrow('c4', 'f7', 'green')
  state.toggleUserSquare('f7', 'red')
  state.toggleUserSquare('e5', 'orange')
  state.toggleUserArrow('f3', 'g5', 'blue')
}

function setUp(state: ChessStore): void {
  state.loadPgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 *')
  state.clearSelection()
  state.selectSquare('g8')
  drawSamples(state)
}

export function BoardLookPreview() {
  const { m } = useI18n()
  const t = m.settings.preview
  const [store] = useState(() => {
    const created = createChessStore()
    setUp(created.getState())
    return created
  })
  // A click on the board clears the drawings; bring the samples back when their look changes.
  const style = useAnnotationStyle()
  useEffect(() => {
    if (!store.getState().annotations.some((annotation) => annotation.owner === 'user')) drawSamples(store.getState())
  }, [store, style])

  return (
    <section aria-label={t.title} className="rounded-2xl border border-line bg-panel p-4 shadow-sm sm:p-5">
      <div className="mx-auto max-w-[min(100%,56vh)]" data-swipe-ignore>
        <ChessBoard store={store} id="settings-preview" />
      </div>
      <div className="mt-4 flex items-start justify-between gap-4">
        <p className="text-sm text-fg-muted">{t.hint}</p>
        <button
          type="button"
          onClick={() => setUp(store.getState())}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold transition-colors hover:bg-elevated"
        >
          <SmoothIcon icon={RotateCcw} className="size-4" />
          {t.reset}
        </button>
      </div>
    </section>
  )
}
