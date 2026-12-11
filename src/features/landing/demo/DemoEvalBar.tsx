import { formatScoreShort, whiteShare } from '@/engine/score'
import type { WhiteScore } from '@/engine/engine.types'

/** Vertical evaluation bar (White at the bottom) for recorded, real engine scores. */
export function DemoEvalBar({ score, label, className = '' }: { score: WhiteScore; label: string; className?: string }) {
  const share = whiteShare(score)
  const whiteAhead = share >= 0.5
  return (
    <div role="img" aria-label={label} className={`relative w-3.5 shrink-0 overflow-hidden rounded-full bg-[#2b2b2b] ring-1 ring-black/15 sm:w-5 ${className}`}>
      <div className="absolute inset-x-0 bottom-0 bg-[#f2f2f2] transition-[height] duration-700 ease-out" style={{ height: `${share * 100}%` }} />
      <span className={`absolute inset-x-0 hidden text-center font-notation text-[9px] font-bold sm:block ${whiteAhead ? 'bottom-1 text-[#2b2b2b]' : 'top-1 text-[#f2f2f2]'}`} aria-hidden="true">
        {formatScoreShort(score)}
      </span>
    </div>
  )
}
