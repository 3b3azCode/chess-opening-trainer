import { ChevronLeft, ChevronRight, GraduationCap, RefreshCw, X } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import type { Color } from '@/chess'
import { useI18n } from '@/i18n'
import { matchingMoves } from '@/review/review.metrics'
import { reviewStore, useReviewStore } from '@/review/review.store'
import type { ReviewResult } from '@/review/review.types'
import { evalToCp, useTimelinePosition } from '@/features/review/reviewView'
import { ClassificationTable } from './ClassificationTable'
import { EvalGraph } from './EvalGraph'
import { KeyMoments } from './KeyMoments'
import { gameResultLabel } from './reviewText'

/** Coach notes: plain sentences assembled only from real review data. */
function coachNotes(result: ReviewResult, name: (color: Color) => string, perspective: Color, m: ReturnType<typeof useI18n>['m']): string[] {
  const t = m.review.summary
  const notes: string[] = [t.coachIntro(result.moves.length, result.settings.depth, result.engine.name)]
  let swing: { ply: number; delta: number } | null = null
  for (const move of result.moves) {
    const previous = result.evals[move.ply - 1] ?? null
    const next = result.evals[move.ply] ?? null
    // Swings into or out of a forced mate have no meaningful pawn size: skip them.
    if (previous?.kind !== 'cp' || next?.kind !== 'cp') continue
    const before = evalToCp(previous)
    const after = evalToCp(next)
    if (before === null || after === null) continue
    const delta = Math.abs(after - before)
    if (swing === null || delta > swing.delta) swing = { ply: move.ply, delta }
  }
  if (swing !== null && swing.delta >= 150) {
    const move = result.moves[swing.ply - 1]
    if (move !== undefined) notes.push(t.coachBigSwing(move.san, move.moveNumber, move.color, `${move.color === 'w' ? '+' : '−'}${(swing.delta / 100).toFixed(1)}`))
  }
  for (const color of [perspective, perspective === 'w' ? 'b' : 'w'] as Color[]) {
    const counts = result.summary[color].counts
    if (counts.blunder + counts.mistake + counts.miss > 0) notes.push(t.coachErrors(name(color), counts.blunder, counts.mistake, counts.miss))
    else if (counts.best > 0) notes.push(t.coachBest(name(color), counts.best))
  }
  return notes
}

export function ReviewSummary() {
  const { m } = useI18n()
  const { result, game, perspective, selection, fromCache, chess } = useReviewStore(
    useShallow((s) => ({ result: s.result, game: s.game, perspective: s.perspective, selection: s.selection, fromCache: s.fromCache, chess: s.chess })),
  )
  const position = useTimelinePosition(chess ?? fallbackChess)
  if (result === null || game === null) return null
  const actions = reviewStore.getState()
  const opponentColor: Color = perspective === 'w' ? 'b' : 'w'
  const player = (color: Color) => (color === 'w' ? game.white : game.black)
  const matches = selection === null ? [] : matchingMoves(result.moves, selection.color, selection.category)
  const unclassified = result.summary.w.unclassified + result.summary.b.unclassified
  const notes = coachNotes(result, (color) => player(color).username, perspective, m)

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="review-summary">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        <div className="rounded-lg border border-line bg-panel p-4" data-testid="coach">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent/15 text-accent ring-1 ring-inset ring-accent/25" aria-hidden="true">
              <GraduationCap className="size-4.5" />
            </span>
            <p className="text-xs font-bold uppercase tracking-wider text-fg-subtle">{m.review.summary.coachTitle}</p>
          </div>
          <ul className="mt-3 space-y-1.5 text-[13px] leading-snug text-fg-muted">
            {notes.map((note) => (
              <li key={note} className="flex gap-2">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent/70" aria-hidden="true" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 inline-block rounded-full bg-app/70 px-2.5 py-1 text-xs font-semibold text-fg">{gameResultLabel(game, m)}</p>
        </div>

        <EvalGraph evals={result.evals} moves={result.moves} currentPly={position.ply} inVariation={!position.onMain} onSelect={(ply) => actions.goToOriginalPly(ply)} />

        <KeyMoments
          result={result}
          onOpen={(ply) => {
            reviewStore.setState({ view: 'moves' })
            actions.goToOriginalPly(ply)
          }}
        />

        <div className="rounded-lg border border-line bg-panel p-3">
        <ClassificationTable
          summary={result.summary}
          reviewed={{ color: perspective, player: player(perspective) }}
          opponent={{ color: opponentColor, player: player(opponentColor) }}
          selection={selection}
          onSelect={(color, category) => actions.selectCategory(color, category)}
        />
        </div>

        {selection !== null && matches.length > 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-line bg-elevated px-2 py-1.5" data-testid="selection-bar">
            <button type="button" aria-label={m.review.summary.previousMatch} onClick={() => actions.stepMatching(-1)} className="rounded-sm p-1 hover:bg-line">
              <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
            </button>
            <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold" aria-live="polite" data-testid="selection-counter">
              {m.review.summary.selected(m.review.summary.categories[selection.category], player(selection.color).username)} ·{' '}
              {m.review.summary.matchCounter(selection.index + 1, matches.length)}
            </p>
            <button type="button" aria-label={m.review.summary.nextMatch} onClick={() => actions.stepMatching(1)} className="rounded-sm p-1 hover:bg-line">
              <ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true" />
            </button>
            <button type="button" aria-label={m.review.summary.clearSelection} onClick={() => actions.clearSelection()} className="rounded-sm p-1 hover:bg-line">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {unclassified > 0 && <p className="text-xs text-fg-subtle">{m.review.summary.unclassifiedNote(unclassified)}</p>}
        <p className="text-[11px] text-fg-subtle">{m.review.summary.accuracyNote}</p>
        <div className="flex items-center justify-between gap-2 text-xs text-fg-subtle">
          {fromCache && <span>{m.review.summary.savedBadge}</span>}
          <button type="button" title={m.review.summary.reanalyzeTitle} onClick={() => void actions.reanalyze()} className="ms-auto flex items-center gap-1 rounded-sm px-1.5 py-1 hover:bg-elevated hover:text-fg">
            <RefreshCw className="size-3.5" aria-hidden="true" />
            {m.review.summary.reanalyze}
          </button>
        </div>
      </div>
      <div className="border-t border-line bg-panel p-3">
        <button type="button" onClick={() => actions.startMoveReview()} className="w-full rounded-lg bg-accent py-3 text-base font-extrabold text-on-accent shadow-sm transition hover:bg-accent-hover" data-testid="start-review">
          {m.review.summary.startReview}
        </button>
      </div>
    </div>
  )
}

// A harmless timeline for the (never rendered) moment before a game is open.
import { createChessStore } from '@/stores/chess.store'
const fallbackChess = createChessStore()
