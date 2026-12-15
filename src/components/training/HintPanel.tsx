import { Eye, Lightbulb } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { Messages } from '@/i18n'
import type { ContentText } from '@/i18n/content'
import type { RepertoireService } from '@/openings/repertoire.service'
import { MAX_HINT_LEVEL } from '@/training/hint.service'
import type { HintContent, HintState } from '@/training/training.types'

interface HintPanelProps {
  repertoire: RepertoireService
  hint: HintState | null
  /** Hints switched on for this session (guided / learn). */
  hintsEnabled: boolean
  /** The user can act now (awaiting a move or looking at feedback). */
  canAct: boolean
  onHint: () => void
  onReveal: () => void
}

/**
 * Progressive hints (levels 1 to 3) and the reveal (level 4). Nothing is shown before it is asked
 * for, and only the newest hint is shown: each level is more concrete than the one before. The
 * reveal shows the answer with its squares, and the buttons have nothing left to offer.
 */
export function HintPanel({ repertoire, hint, hintsEnabled, canAct, onHint, onReveal }: HintPanelProps) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const level = hint?.level ?? 0
  const revealed = level >= MAX_HINT_LEVEL
  // The reveal comes first, then the squares it names (level 3).
  const shown = hint === null ? [] : revealed ? hint.content.filter((item) => item.level >= 3).reverse() : hint.content.slice(-1)
  return (
    <section aria-label={m.training.setup.hints} className="flex flex-col gap-3 px-4 pb-4">
      {!revealed && <div className="flex gap-2">
        {hintsEnabled && (
          <button
            type="button"
            onClick={onHint}
            disabled={!canAct || level >= MAX_HINT_LEVEL - 1}
            className={BUTTON}
          >
            <SmoothIcon icon={Lightbulb} className="size-4" />
            {m.training.hints.button(Math.min(level + 1, MAX_HINT_LEVEL - 1), MAX_HINT_LEVEL - 1)}
          </button>
        )}
        <button type="button" onClick={onReveal} disabled={!canAct} className={BUTTON}>
          <SmoothIcon icon={Eye} className="size-4" />
          {m.training.hints.reveal}
        </button>
      </div>}
      {hint !== null && shown.length > 0 && (
        <ol className="flex flex-col gap-1.5 text-sm" aria-live="polite" data-testid="hint-list">
          {shown.map((item) => (
            <li key={item.level} className="rounded-lg bg-sidebar/60 px-3 py-2">
              <span className="me-1.5 text-xs font-bold text-secondary">{levelName(item.level, m)}</span>
              <HintText item={item} repertoire={repertoire} content={content} m={m} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

const BUTTON =
  'flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-elevated px-3 text-sm font-semibold text-fg-muted transition-colors hover:bg-line hover:text-fg disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-elevated disabled:hover:text-fg-muted'

function levelName(level: number, m: Messages): string {
  return [m.training.hints.level1, m.training.hints.level2, m.training.hints.level3, m.training.hints.level4][level - 1] ?? ''
}

function HintText({ item, repertoire, content, m }: { item: HintContent; repertoire: RepertoireService; content: ContentText; m: Messages }) {
  const t = m.training.hints
  switch (item.level) {
    case 1: {
      const note = item.note === null ? null : content.note(item.note)
      if (item.source === 'opponent-threat' && note?.threat !== undefined) return <span>{t.threat(note.threat)}</span>
      if (item.source === 'plan' && note?.plan !== undefined) return <span>{t.plan(note.plan)}</span>
      if (item.source === 'opponent-note' && note !== null) return <span>{note.text}</span>
      if (item.themes.length > 0) {
        const variation = item.variationId === null ? null : repertoire.getVariation(item.variationId)
        return (
          <span>
            {t.themes}{' '}
            {variation !== null && <span className="text-fg-subtle">({content.variationName(variation)}) </span>}
            {item.themes.map((theme) => content.theme(theme)).join(' · ')}
          </span>
        )
      }
      return <span className="text-fg-subtle">{t.noClue}</span>
    }
    case 2: {
      const facts = [t.piece(item.piece)]
      if (item.isCastle) facts.push(t.castle)
      else if (item.isCapture) facts.push(t.capture)
      if (item.givesCheck) facts.push(t.check)
      if (item.motifs.length > 0) facts.push(t.motifs(item.motifs.map((motif) => content.motif(motif)).join(', ')))
      return <span>{facts.join(' ')}</span>
    }
    case 3:
      return <span>{t.squares(item.from, item.to)}</span>
    case 4: {
      const note = item.note === null ? null : content.note(item.note)
      return (
        <span>
          {t.answer(item.san)}
          {note !== null && <span className="mt-1 block text-fg-muted">{note.text}</span>}
        </span>
      )
    }
  }
}
