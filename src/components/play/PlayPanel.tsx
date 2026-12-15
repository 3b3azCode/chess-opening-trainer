import { FlipVertical2, Loader2, RotateCcw, Undo2, Flag, Trophy, Handshake, Frown, Swords } from 'lucide-react'
import { useState } from 'react'
import { useStore } from 'zustand'
import { Confetti } from '@/components/ui/Confetti'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { IconTile } from '@/components/ui/IconTile'
import { featureTint } from '@/app/feature-colors'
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
  'flex items-center justify-center gap-1.5 min-h-10 rounded-sm bg-fg/[0.07] px-3 text-sm font-semibold transition-colors hover:bg-fg/[0.14] max-lg:min-h-11 disabled:cursor-not-allowed disabled:opacity-40'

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
      <header className="flex items-center gap-3 border-b border-fg/[0.08] px-4 py-3">
        <IconTile icon={Swords} size="md" tint={featureTint('/play')} />
        <div className="min-w-0">
          <h1 className="text-base font-semibold">{t.title}</h1>
          <p className="truncate text-xs text-fg-muted">{t.game.computer(levelName)}</p>
        </div>
      </header>

      {phase === 'over' && result !== null ? (
        <div className="flex flex-col gap-3 border-b border-fg/[0.08] p-4" data-testid="play-result" data-outcome={result.outcome}>
          {result.outcome === 'win' && <Confetti />}
          <div className="flex items-center gap-3">
            <span className={`grid size-11 place-items-center rounded-xl ${result.outcome === 'win' ? 'bg-success/15 text-success' : result.outcome === 'loss' ? 'bg-danger/15 text-danger' : 'bg-fg/5 text-fg-muted'}`}>
              {result.outcome === 'win' ? <SmoothIcon icon={Trophy} className="size-6" /> : result.outcome === 'loss' ? <SmoothIcon icon={Frown} className="size-6" /> : <SmoothIcon icon={Handshake} className="size-6" />}
            </span>
            <div>
              <p className="text-xl font-semibold">{t.over[result.outcome]}</p>
              <p className="text-sm text-fg-muted">{result.end === 'draw' ? t.over.detail.draw : result.end === 'resign' ? t.over.detail.resign : t.over.detail.checkmate}</p>
            </div>
          </div>
          {hasMoves && (
            <button type="button" onClick={onReview} className="h-12 rounded-md bg-accent font-semibold text-on-accent transition-colors hover:bg-accent-hover">
              {t.over.review}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => actions.start()} className={BTN}>
              <SmoothIcon icon={RotateCcw} className="size-4" />
              {t.over.rematch}
            </button>
            <button type="button" onClick={() => actions.newGame()} className={BTN}>
              {t.over.newGame}
            </button>
          </div>
        </div>
      ) : (
        <div className="border-b border-fg/[0.08] px-4 py-3" aria-live="polite">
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
                  <SmoothIcon icon={Loader2} className="size-4 animate-spin text-fg" />
                  <span className="text-fg-muted">{t.game.thinking}</span>
                </>
              ) : (
                <>
                  <span className="size-2 rounded-full bg-fg-muted" aria-hidden="true" />
                  {t.game.yourMove}
                </>
              )}
            </p>
          )}
          {playing && !snapshot.isLive && (
            <button type="button" onClick={() => chess.getState().goToLive()} className="mt-1 min-h-9 text-sm font-semibold text-fg max-lg:min-h-11 hover:text-fg">
              {t.game.notLive} {t.game.backToGame}
            </button>
          )}
        </div>
      )}

      {config.coach && playing && (
        <div className="flex items-center justify-between gap-2 border-b border-fg/[0.08] py-2 ps-4 pe-3">
          <span className="text-sm font-semibold">{t.game.coachTitle}</span>
          <ShowBestMovesToggle />
        </div>
      )}

      <VariationMoveList store={chess} badgeFor={config.coach ? badgeFor : undefined} className="max-h-72 min-h-32 lg:max-h-none lg:flex-1" />

      {playing && (
        <div className="glass-bar flex flex-col gap-2 border-t p-3 lg:sticky lg:bottom-0">
          {confirming ? (
            <div role="alertdialog" aria-label={t.game.resignAsk} className="flex flex-col gap-2 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm">
              <p className="font-semibold">{t.game.resignAsk}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setConfirming(false); actions.resign() }} className="min-h-10 rounded-sm bg-[#b3332e] px-3 font-semibold text-white transition-colors hover:bg-[#c43f39] max-lg:min-h-11">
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
                <SmoothIcon icon={Undo2} className="size-4" />
                {t.game.takeBack}
              </button>
              <button type="button" onClick={() => chess.getState().flipBoard()} aria-label={t.game.flip} title={t.game.flip} className={BTN}>
                <SmoothIcon icon={FlipVertical2} className="size-4" />
              </button>
              <button type="button" onClick={() => setConfirming(true)} className={`${BTN} hover:text-danger`}>
                <SmoothIcon icon={Flag} className="size-4" />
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
