import type { Color } from '@/chess'
import { formatScoreShort, whiteShare } from '@/engine'
import type { WhiteScore } from '@/engine'
import { useI18n } from '@/i18n'
import type { Messages } from '@/i18n'
import type { TerminalEvaluation } from '@/stores/engine.store'

export type EvalBarState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error' }
  /** Analyzing, but no complete depth yet for this position. */
  | { readonly kind: 'pending' }
  | { readonly kind: 'score'; readonly score: WhiteScore; readonly depth: number }
  | { readonly kind: 'terminal'; readonly terminal: TerminalEvaluation }

interface EvalBarProps {
  height: number
  /** Board orientation: the side shown at the bottom of the board is at the bottom of the bar. */
  orientation: Color
  state: EvalBarState
}

export const EVAL_BAR_WIDTH = 22

/**
 * Vertical evaluation bar driven by real Stockfish results (White's perspective).
 * Fill uses the bounded visual mapping of whiteShare(); it is not a win probability.
 * Without a current result there is no fill at all (never a fake 50/50).
 */
export function EvalBar({ height, orientation, state }: EvalBarProps) {
  const { m } = useI18n()
  const { share, label, labelSide, description } = view(state, m)
  const whiteAtBottom = orientation === 'w'
  const hasFill = share !== null

  return (
    <div
      role="img"
      aria-label={m.evalBar.aria(description)}
      title={description}
      data-testid="eval-bar"
      className="relative shrink-0 overflow-hidden rounded-[6px] bg-elevated/60 ring-1 ring-fg/10"
      style={{ height, width: EVAL_BAR_WIDTH }}
    >
      {hasFill && (
        <>
          <div className="absolute inset-0 bg-[#2b303a]" aria-hidden="true" />
          <div
            className="absolute inset-x-0 bg-[#f0f0f0] transition-[height] duration-300 ease-out"
            style={{ height: `${share * 100}%`, [whiteAtBottom ? 'bottom' : 'top']: 0 }}
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 top-1/2 h-px bg-[#7f8898]" aria-hidden="true" />
        </>
      )}
      {label !== null && (
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 text-center text-[10px] font-semibold tracking-tight leading-none ${
            labelSide === 'w' ? 'text-[#22262e]' : 'text-[#f0f0f0]'
          }`}
          style={{
            [(labelSide === 'w') === whiteAtBottom ? 'bottom' : 'top']: 3,
          }}
        >
          {label}
        </span>
      )}
      {!hasFill && (
        <span
          className="absolute inset-0 flex select-none items-center justify-center whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-fg-subtle"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          aria-hidden="true"
        >
          {state.kind === 'loading' ? m.evalBar.loading : state.kind === 'error' ? m.evalBar.error : m.evalBar.analyzing}
        </span>
      )}
    </div>
  )
}

/** Spoken description of a score (same wording rules as engine/score describeScore). */
function describe(score: WhiteScore, m: Messages): string {
  if (score.kind === 'mate') return score.moves === 0 ? m.evalBar.mated(score.winner) : m.evalBar.matesIn(score.winner, score.moves)
  if (Math.abs(score.cp) < 5) return m.evalBar.equal
  return m.evalBar.better(score.cp > 0 ? 'w' : 'b', (Math.abs(score.cp) / 100).toFixed(2))
}

function view(state: EvalBarState, m: Messages): {
  share: number | null
  label: string | null
  labelSide: Color
  description: string
} {
  switch (state.kind) {
    case 'loading':
      return { share: null, label: null, labelSide: 'w', description: m.evalBar.descLoading }
    case 'error':
      return { share: null, label: null, labelSide: 'w', description: m.evalBar.descError }
    case 'pending':
      return { share: null, label: null, labelSide: 'w', description: m.evalBar.descPending }
    case 'terminal': {
      const { terminal } = state
      if (terminal.kind === 'checkmate') {
        return {
          share: terminal.winner === 'w' ? 1 : 0,
          label: terminal.winner === 'w' ? '1-0' : '0-1',
          labelSide: terminal.winner,
          description: m.evalBar.descMate(terminal.winner),
        }
      }
      return { share: 0.5, label: '½', labelSide: 'w', description: m.evalBar.descDraw(terminal.reason) }
    }
    case 'score': {
      const { score } = state
      const side: Color =
        score.kind === 'mate' ? score.winner : score.cp >= 0 ? 'w' : 'b'
      return {
        share: whiteShare(score),
        label: formatScoreShort(score),
        labelSide: side,
        description: m.evalBar.descScore(describe(score, m), state.depth),
      }
    }
  }
}
