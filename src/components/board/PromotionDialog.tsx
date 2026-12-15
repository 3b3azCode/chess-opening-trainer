import { useEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { Color, PromotionPiece, Square } from '@/chess'
import { pieceCode } from '@/themes'
import type { PieceTheme } from '@/themes'
import { promotionPlacement } from './board.mapping'
import { useI18n } from '@/i18n'
import { PieceImage } from './PieceImage'

/** Order from the promotion square outwards. */
const CHOICES: readonly PromotionPiece[] = ['q', 'n', 'r', 'b']

const KEY_TO_PIECE: Readonly<Record<string, PromotionPiece>> = { q: 'q', r: 'r', b: 'b', n: 'n' }

interface PromotionDialogProps {
  to: Square
  color: Color
  orientation: Color
  theme: PieceTheme
  onSelect: (piece: PromotionPiece) => void
  onCancel: () => void
}

/**
 * Promotion picker drawn over the board, covering the promotion file.
 * Keyboard: arrows / Tab move focus, Enter or Space selects,
 * Q / R / B / N select directly, Escape cancels. Clicking outside cancels.
 */
export function PromotionDialog({ to, color, orientation, theme, onSelect, onCancel }: PromotionDialogProps) {
  const { m } = useI18n()
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([])
  const { column, fromTop } = promotionPlacement(to, color, orientation)

  useEffect(() => {
    buttonsRef.current[0]?.focus()
  }, [])

  const focusAt = (index: number): void => {
    const count = CHOICES.length + 1 // pieces + cancel button
    buttonsRef.current[(index + count) % count]?.focus()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const current = buttonsRef.current.findIndex((button) => button === document.activeElement)
    const key = event.key.toLowerCase()
    const direct = KEY_TO_PIECE[key]
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
    } else if (direct !== undefined && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      onSelect(direct)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault()
      focusAt(current + (fromTop ? 1 : -1))
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault()
      focusAt(current + (fromTop ? -1 : 1))
    } else if (event.key === 'Tab') {
      event.preventDefault()
      focusAt(current + (event.shiftKey ? -1 : 1))
    }
  }

  return (
    <div className="absolute inset-0 z-20" onKeyDown={handleKeyDown}>
      <div className="absolute inset-0 bg-black/40" aria-hidden="true" onClick={onCancel} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={m.promotion.choose}
        className={`absolute flex w-[12.5%] overflow-hidden rounded-sm bg-elevated shadow-2xl ${
          fromTop ? 'top-0 flex-col' : 'bottom-0 flex-col-reverse'
        }`}
        style={{ left: `${column * 12.5}%` }}
      >
        {CHOICES.map((piece, index) => {
          const code = pieceCode(color, piece)
          return (
            <button
              key={piece}
              ref={(element) => {
                buttonsRef.current[index] = element
              }}
              type="button"
              aria-label={m.promotion.promoteTo(piece)}
              onClick={() => onSelect(piece)}
              className="aspect-square w-full bg-fg/90 p-[6%] outline-none hover:bg-secondary-hover focus-visible:bg-secondary-hover focus-visible:ring-2 focus-visible:ring-secondary"
            >
              <PieceImage code={code} theme={theme} alt="" />
            </button>
          )
        })}
        <button
          ref={(element) => {
            buttonsRef.current[CHOICES.length] = element
          }}
          type="button"
          aria-label={m.promotion.cancel}
          onClick={onCancel}
          className="flex h-8 w-full items-center justify-center bg-panel text-fg-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-secondary"
        >
          <SmoothIcon icon={X} className="size-4" />
        </button>
      </div>
    </div>
  )
}
