import { FlipVertical2, Loader2, RotateCcw, Undo2, Flag, Trophy, Handshake, Frown } from 'lucide-react'
import { useState } from 'react'
import { useStore } from 'zustand'
import { Confetti } from '@/components/ui/Confetti'
import { useShallow } from 'zustand/react/shallow'
import { ShowBestMovesToggle } from '@/components/analysis/ShowBestMovesToggle'
import type { MoveBadge } from '@/components/workspace/MoveHistory'
import { VariationMoveList } from '@/components/workspace/VariationMoveList'
import { useI18n } from '@/i18n'
import { playStore, usePlayStore } from '@/play/play.store'

interface PlayPanelProps {
  badgeFor?: (nodeId: string) => MoveBadge | null
  onReview: () => void
}

const BTN =
  'flex items-center justify-center gap-1.5 rounded-md bg-elevated px-3 py-2 text-sm font-semibold transition-colors hover:bg-line disabled:cursor-not-allowed disabled:opacity-40'

export function PlayPanel({ badgeFor, onReview }: PlayPanelProps) {
  const { m } = useI18n()
  const t = m.play
  const { phase, chess, thinking, result, config, engineProblem, userColor } = usePlayStore(
    useShallow((s) => ({ phase: s.phase, chess: s.chess, thinking: s.thinking, result: s.result, config: s.config, engineProblem: s.engineProblem, userColor: s.userColor })),
  )
  const [confirming, setConfirming] = useState(false)
  const snapshot = useStore(chess ?? emptyStore, (s) => s.snapshot)
  if (chess === null) return null
  const actions = playStore.getState()
  const playing = phase === 'playing'
  const levelName = t.setup.levels[config.level].name
  const hasMoves = snapshot.moves.length > 0
  const canTakeBack = playing && snapshot.moves.length >= (userColor === 'w' ? 1 : 2)

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="grid size-9 place-items-center rounded-lg bg-[color-mix(in_srgb,#8b5cf6_14%,transparent)]">
          <img src="/icons/nav/play.svg" alt="" className="size-6" />
        </span>
        <div className="min-w-0">
          <h1 className="text-base font-bold">{t.title}</h1>
          <p className="truncate text-xs text-fg-muted">{t.game.computer(levelName)}</p>
        </div>
      </header>

      {phase === 'over' && result !== null ? (
        <div className="flex flex-col gap-3 border-b border-line p-4" data-testid="play-result" data-outcome={result.outcome}>
          {result.outcome === 'win' && <Confetti />}
          <div className="flex items-center gap-3">
            <span className={`grid size-11 place-items-center rounded-xl ${result.outcome === 'win' ? 'bg-accent/15 text-accent' : result.outcome === 'loss' ? 'bg-danger/15 text-danger' : 'bg-fg/5 text-fg-muted'}`}>
              {result.outcome === 'win' ? <Trophy className="size-6" aria-hidden="true" /> : result.outcome === 'loss' ? <Frown className="size-6" aria-hidden="true" /> : <Handshake className="size-6" aria-hidden="true" />}
            </span>
            <div>
              <p className="text-xl font-extrabold">{t.over[result.outcome]}</p>
              <p className="text-sm text-fg-muted">{result.end === 'draw' ? t.over.detail.draw : result.end === 'resign' ? t.over.detail.resign : t.over.detail.checkmate}</p>
            </div>
          </div>
          {hasMoves && (
            <button type="button" onClick={onReview} className="h-11 rounded-lg bg-accent font-bold text-on-accent shadow-sm transition hover:bg-accent-hover">
              {t.over.review}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => actions.start()} className={BTN}>
              <RotateCcw className="size-4" aria-hidden="true" />
              {t.over.rematch}
            </button>
            <button type="button" onClick={() => actions.newGame()} className={BTN}>
              {t.over.newGame}
            </button>
          </div>
        </div>
      ) : (
        <div className="border-b border-line px-4 py-3" aria-live="polite">
          {engineProblem !== null ? (
            <div role="alert" className="flex flex-col gap-2 text-sm">
              <p className="text-danger">{t.game.engineProblem(engineProblem)}</p>
              <button type="button" onClick={() => actions.retryOpponent()} className={BTN}>
                {t.game.retry}
              </button>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm font-semibold" data-testid="play-status">
              {thinking ? (
                <>
                  <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
                  <span className="text-fg-muted">{t.game.thinking}</span>
                </>
              ) : (
                <>
                  <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
                  {t.game.yourMove}
                </>
              )}
            </p>
          )}
          {playing && !snapshot.isLive && (
            <button type="button" onClick={() => chess.getState().goToLive()} className="mt-2 text-xs font-semibold text-accent hover:text-accent-hover">
              {t.game.notLive} {t.game.backToGame}
            </button>
          )}
        </div>
      )}

      {config.coach && playing && (
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
          <span className="text-xs font-bold uppercase tracking-wider text-fg-subtle">{t.game.coachTitle}</span>
          <ShowBestMovesToggle />
        </div>
      )}

      <VariationMoveList store={chess} badgeFor={config.coach ? badgeFor : undefined} className="max-h-72 min-h-32 lg:max-h-none lg:flex-1" />

      {playing && (
        <div className="flex flex-col gap-2 border-t border-line p-3">
          {confirming ? (
            <div role="alertdialog" aria-label={t.game.resignAsk} className="flex flex-col gap-2 rounded-lg border border-danger/40 bg-danger/10 p-3 text-sm">
              <p className="font-semibold">{t.game.resignAsk}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setConfirming(false); actions.resign() }} className="rounded-md bg-danger px-3 py-2 font-semibold text-white">
                  {t.game.resignYes}
                </button>
                <button type="button" onClick={() => setConfirming(false)} className={BTN}>
                  {t.game.resignNo}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button type="button" title={t.game.takeBackTitle} disabled={!canTakeBack} onClick={() => actions.takeBack()} className={BTN}>
                <Undo2 className="size-4" aria-hidden="true" />
                {t.game.takeBack}
              </button>
              <button type="button" onClick={() => chess.getState().flipBoard()} aria-label={t.game.flip} title={t.game.flip} className={BTN}>
                <FlipVertical2 className="size-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setConfirming(true)} className={`${BTN} hover:text-danger`}>
                <Flag className="size-4" aria-hidden="true" />
                {t.game.resign}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

import { createChessStore } from '@/stores/chess.store'
const emptyStore = createChessStore()
