import type { CSSProperties } from 'react'
import { useI18n } from '@/i18n'
import { CLASSIFICATION_BADGES } from '@/themes/classification'
import { primaryBadge } from '@/training/move-classification.service'
import type { ClassifiedMove } from '@/training/move-classification.types'
import { MoveClassificationBadge } from './MoveClassificationBadge'
import { formatMoverScore } from './trainingText'

interface ClassificationDetailsProps {
  move: ClassifiedMove
  /** Hide the engine's best move and line (the position is still to be solved). */
  hideBestMove: boolean
  /** Engine feedback switched off for the session. */
  engineOff: boolean
}

/**
 * Both classification dimensions of one move: the repertoire verdict (decides correctness)
 * and the engine quality (real Stockfish evidence, or an explicit pending / unclassified
 * state). Engine numbers shown here are exactly what the engine reported.
 */
export function ClassificationDetails({ move, hideBestMove, engineOff }: ClassificationDetailsProps) {
  const { m } = useI18n()
  const t = m.training.details
  const kind = primaryBadge({ repertoire: move.repertoire, engine: move.engine })
  const { engine } = move
  const evidence = engine.evidence
  const quality = engine.status === 'classified' ? engine.quality : null

  return (
    <section aria-label={t.heading} className="flex flex-col gap-2 border-b border-line px-4 py-3 text-sm" data-testid="classification-details">
      <header className="flex items-center gap-2">
        <MoveClassificationBadge kind={kind} label={m.training.badges[kind]} size={22} attempt={!move.committed} />
        <h2 className="font-bold">
          <span dir="ltr">{move.san}</span> · {m.training.badges[kind]}
        </h2>
      </header>
      {!move.committed && <p className="text-xs text-fg-subtle">{t.attempt}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-fg-subtle">{t.repertoire}</dt>
        <dd data-testid="repertoire-verdict">{m.training.verdicts[move.repertoire]}</dd>
        <dt className="text-fg-subtle">{t.engine}</dt>
        <dd data-testid="engine-verdict">
          {engineOff || engine.status === 'unavailable' ? (
            <span className="text-fg-subtle">{engineOff ? t.off : t.unavailable}</span>
          ) : engine.status === 'pending' ? (
            <span className="text-fg-muted">{t.pending}</span>
          ) : engine.status === 'unclassified' ? (
            <span className="text-fg-muted">{t.unclassified(engine.reason === null ? '' : t.reasons[engine.reason])}</span>
          ) : quality !== null ? (
            <span className="badge-text font-semibold" style={{ '--badge': CLASSIFICATION_BADGES[quality].background } as CSSProperties}>
              {m.training.badges[quality]}
            </span>
          ) : null}
        </dd>
      </dl>
      {engine.status === 'classified' && evidence !== null && (
        <div className="flex flex-col gap-1 rounded-md bg-sidebar/60 px-3 py-2 text-xs text-fg-muted" data-testid="engine-evidence">
          <div className="flex justify-between gap-2">
            <span>{t.before}</span>
            <span dir="ltr" className="font-mono text-fg">{formatMoverScore(evidence.baseline, m)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>{t.after}</span>
            <span dir="ltr" className="font-mono text-fg">{formatMoverScore(evidence.played, m)}</span>
          </div>
          {evidence.cpLoss !== null && evidence.cpLoss > 0 && <p>{t.loss(evidence.cpLoss)}</p>}
          {evidence.mateTransition !== 'none' && <p>{t.transitions[evidence.mateTransition]}</p>}
          {hideBestMove ? (
            <p className="italic text-fg-subtle">{t.bestHidden}</p>
          ) : (
            evidence.bestMoveSan !== null &&
            evidence.bestMoveUci !== move.uci && (
              <>
                <p>{t.bestMove(evidence.bestMoveSan)}</p>
                {evidence.bestLineSan.length > 0 && (
                  <p>
                    {t.line}:{' '}
                    <span dir="ltr" className="font-mono">
                      {evidence.bestLineSan.slice(0, 6).join(' ')}
                    </span>
                  </p>
                )}
              </>
            )
          )}
          <p className="text-fg-subtle">
            {evidence.engineName} · {t.depth(evidence.baselineDepth, evidence.playedDepth)} · {t.moverView}
          </p>
          <p className="text-[11px] text-fg-subtle">{t.heuristic}</p>
        </div>
      )}
    </section>
  )
}
