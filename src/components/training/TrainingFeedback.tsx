import { CheckCircle2, CircleAlert, Info, RotateCcw, XCircle } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { ReactNode } from 'react'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { MoveNote } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { Feedback } from '@/training/training.types'

interface TrainingFeedbackProps {
  repertoire: RepertoireService
  feedback: Feedback
  /** The attempt is waiting for a decision (phase "feedback"). */
  open: boolean
  onRetry: () => void
  onFollow: () => void
}

type Tone = 'success' | 'info' | 'warning' | 'danger'

const TONE_CLASS: Record<Tone, string> = {
  success: 'border-success/40 bg-success/10',
  info: 'border-line bg-elevated/60',
  warning: 'border-warning/40 bg-warning/10',
  danger: 'border-danger/40 bg-danger/10',
}

/** Structured feedback for the latest attempt. Explanations come only from authored repertoire notes. */
export function TrainingFeedback({ repertoire, feedback, open, onRetry, onFollow }: TrainingFeedbackProps) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const t = m.training.feedback
  const variationNames = (ids: readonly string[]): string =>
    ids
      .map((id) => repertoire.getVariation(id))
      .filter((variation) => variation !== null)
      .map((variation) => content.variationName(variation))
      .join(', ')
  const noteText = (note: MoveNote | null): string | null => (note === null ? null : content.note(note).text)

  let tone: Tone = 'info'
  let title: string
  const lines: (string | null)[] = []
  let actions: ReactNode = null
  const retry = (
    <ActionButton onClick={onRetry} icon={<SmoothIcon icon={RotateCcw} className="size-4" />}>
      {t.tryAgain}
    </ActionButton>
  )

  switch (feedback.kind) {
    case 'correct':
      tone = 'success'
      title = t.correct(feedback.san)
      lines.push(noteText(feedback.note))
      break
    case 'alternative':
      if (feedback.committed) {
        tone = 'success'
        title = t.alternative(feedback.san)
        if (feedback.mainSan !== null && feedback.mainSan !== feedback.san) lines.push(t.mainWas(feedback.mainSan))
      } else {
        title = t.alternativeLearn(feedback.san)
        actions = open && (
          <>
            <ActionButton onClick={onFollow}>{t.follow}</ActionButton>
            <ActionButton onClick={onRetry}>{t.keepLine}</ActionButton>
          </>
        )
      }
      lines.push(noteText(feedback.note))
      break
    case 'transposition':
      tone = 'success'
      title = t.transposition(feedback.san)
      if (feedback.variationIds.length > 0) lines.push(variationNames(feedback.variationIds))
      break
    case 'outside-selection':
      tone = 'warning'
      title = t.outsideSelection(feedback.san)
      if (feedback.variationIds.length > 0) lines.push(t.outsideSelectionIn(variationNames(feedback.variationIds)))
      lines.push(noteText(feedback.note))
      actions = open && retry
      break
    case 'known-mistake':
      tone = 'danger'
      title = t.knownMistake(feedback.san)
      lines.push(feedback.note === null ? null : (content.note(feedback.note).warning ?? content.note(feedback.note).text))
      actions = open && retry
      break
    case 'outside-repertoire':
      tone = 'warning'
      title = t.outsideRepertoire(feedback.san)
      lines.push(t.outsideNote)
      actions = open && retry
      break
    case 'revealed':
      title = t.revealed(feedback.san)
      lines.push(noteText(feedback.note))
      break
    case 'demonstrated':
      title = t.demonstrated(feedback.san)
      lines.push(noteText(feedback.note))
      break
  }

  const Icon = tone === 'success' ? CheckCircle2 : tone === 'danger' ? XCircle : tone === 'warning' ? CircleAlert : Info
  const iconColor = tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-fg-subtle'

  return (
    <div role="status" aria-live="polite" className={`mx-4 mb-4 animate-fade-in rounded-xl border px-4 py-3 text-sm ${TONE_CLASS[tone]}`} data-testid="training-feedback" data-feedback={feedback.kind}>
      <p className="flex items-start gap-2 font-semibold">
        <SmoothIcon icon={Icon} className={`mt-0.5 size-4 shrink-0 ${iconColor}`} />
        <span>{title}</span>
      </p>
      {lines
        .filter((line): line is string => line !== null && line !== '')
        .map((line, index) => (
          <p key={index} className="mt-1 ps-6 text-fg-muted">
            {line}
          </p>
        ))}
      {actions !== null && actions !== false && <div className="mt-2 flex flex-wrap gap-2 ps-6">{actions}</div>}
    </div>
  )
}

function ActionButton({ onClick, icon, children }: { onClick: () => void; icon?: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-10 items-center gap-1.5 rounded-lg bg-elevated px-4 text-sm font-semibold text-fg transition-colors hover:bg-line"
    >
      {icon}
      {children}
    </button>
  )
}
