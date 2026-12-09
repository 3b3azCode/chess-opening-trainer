import { MoveRight, Repeat2, Wand2 } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { DecisionView } from '@/training/training.types'

interface LearnCardProps {
  repertoire: RepertoireService
  decision: DecisionView | null
  canAct: boolean
  canRepeat: boolean
  onDemonstrate: () => void
  onRepeat: () => void
  /**
   * full (default): everything. essential: the recommended move, its main explanation and the
   * actions (compact mobile view). details: the opponent's idea, plan, warnings and alternatives.
   */
  variant?: 'full' | 'essential' | 'details'
}

/**
 * Learn mode: the recommended move with its authored explanation, the opponent's idea, and the
 * other accepted moves (explained, never silently switched to).
 */
export function LearnCard({ repertoire, decision, canAct, canRepeat, onDemonstrate, onRepeat, variant = 'full' }: LearnCardProps) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const t = m.training.learn
  const opponentNote = decision?.opponentNote === null || decision === null ? null : content.note(decision.opponentNote)
  const note = decision?.recommended.note === null || decision === null ? null : content.note(decision.recommended.note)
  const alternatives = decision === null ? [] : decision.accepted.slice(1)
  const essential = variant !== 'details'
  const details = variant !== 'essential'

  if (variant === 'details' && decision === null) return null

  return (
    <section
      className={variant === 'details' ? 'flex flex-col gap-3 text-sm' : `flex flex-col gap-3 px-4 py-3 text-sm ${variant === 'full' ? 'border-b border-line' : ''}`}
      aria-label={variant === 'details' ? m.mobileStudy.explanation : t.recommended}
      data-testid={variant === 'details' ? 'learn-details' : 'learn-card'}
    >
      {essential && variant === 'essential' && decision !== null && decision.opponentSan !== null && (
        <p className="text-xs font-semibold text-fg-subtle">{m.training.panel.opponentPlayed(decision.opponentSan)}</p>
      )}
      {details && decision !== null && opponentNote !== null && (
        <div className="rounded-md bg-sidebar/60 px-3 py-2">
          {decision.opponentSan !== null && <p className="text-xs font-semibold text-fg-subtle">{m.training.panel.opponentPlayed(decision.opponentSan)}</p>}
          <p className="text-fg-muted">{opponentNote.text}</p>
          {opponentNote.threat !== undefined && <p className="mt-1 text-warning">{m.training.hints.threat(opponentNote.threat)}</p>}
        </div>
      )}
      {essential && decision !== null && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-fg-subtle">{t.recommended}</p>
          <p className="mt-1 flex items-center gap-2 text-xl font-bold">
            <MoveRight className="size-5 text-accent rtl:-scale-x-100" aria-hidden="true" />
            <span dir="ltr" data-testid="recommended-move">{decision.recommended.san}</span>
          </p>
          <p className="mt-1.5 text-fg-muted">{note?.text ?? t.noExplanation}</p>
          {variant === 'full' && note?.plan !== undefined && <p className="mt-1 text-fg-muted">{m.training.hints.plan(note.plan)}</p>}
          {variant === 'full' && note?.warning !== undefined && <p className="mt-1 text-warning">{note.warning}</p>}
          <p className="mt-2 text-xs text-fg-subtle">{t.play}</p>
        </div>
      )}
      {variant === 'details' && note?.plan !== undefined && <p className="text-fg-muted">{m.training.hints.plan(note.plan)}</p>}
      {variant === 'details' && note?.warning !== undefined && <p className="text-warning">{note.warning}</p>}
      {details && alternatives.length > 0 && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-fg-subtle">{t.alternatives}</p>
          <ul className="mt-1 flex flex-col gap-1">
            {alternatives.map((move) => {
              const altNote = move.note === null ? null : content.note(move.note)
              const lines = move.lineIds
                .map((id) => repertoire.getLine(id))
                .filter((line) => line !== null)
                .slice(0, 2)
                .map((line) => content.lineName(line))
              return (
                <li key={move.uci} className="rounded-md border border-line px-2.5 py-1.5">
                  <span dir="ltr" className="font-bold">{move.san}</span>
                  {lines.length > 0 && <span className="ms-2 text-xs text-fg-subtle">{t.alternativeOf(lines.join(' · '))}</span>}
                  {altNote !== null && <p className="text-xs text-fg-muted">{altNote.text}</p>}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {essential && <div className="flex gap-2">
        <button type="button" onClick={onDemonstrate} disabled={!canAct || decision === null} className={BUTTON}>
          <Wand2 className="size-4" aria-hidden="true" />
          {t.demonstrate}
        </button>
        <button type="button" onClick={onRepeat} disabled={!canRepeat} className={BUTTON}>
          <Repeat2 className="size-4" aria-hidden="true" />
          {t.repeat}
        </button>
      </div>}
    </section>
  )
}

const BUTTON =
  'flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-elevated px-3 text-sm font-semibold text-fg-muted transition-colors hover:bg-line hover:text-fg disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-elevated disabled:hover:text-fg-muted'
