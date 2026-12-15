import { Crown, Hash } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import { checkmateMarks } from '@/chess'
import type { Color, Square } from '@/chess'
import type { ChessStore } from '@/stores/chess.store'

/**
 * Small badges on a checkmate shown on the board: a crown on the winner's king, the mate sign on
 * the mated king. Only for a real checkmate in the displayed position, so stepping back, a retry
 * or a new game removes them. Decorative (the status text says checkmate); never takes pointer events.
 */
export function MateBadges({ store }: { store: StoreApi<ChessStore> }) {
  const fen = useStore(store, (s) => s.snapshot.fen)
  const isMate = useStore(store, (s) => s.snapshot.status.status === 'checkmate')
  const orientation = useStore(store, (s) => s.orientation)
  const mate = useMemo(() => (isMate ? checkmateMarks(fen) : null), [isMate, fen])
  if (mate === null) return null
  // After the crimson squares have appeared.
  const delay = 120 + mate.blockedSquares.length * 70
  return (
    <div key={fen} aria-hidden="true" className="pointer-events-none absolute inset-0" data-testid="mate-badges">
      <Badge square={mate.winnerKing} orientation={orientation} icon={Crown} tone="#34d399" delay={delay} testId="mate-winner" />
      <Badge square={mate.loserKing} orientation={orientation} icon={Hash} tone="#f87171" delay={delay + 80} testId="mate-loser" />
    </div>
  )
}

function Badge({ square, orientation, icon: Icon, tone, delay, testId }: { square: Square; orientation: Color; icon: LucideIcon; tone: string; delay: number; testId: string }) {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1])
  const column = orientation === 'w' ? file : 7 - file
  const row = orientation === 'w' ? 8 - rank : rank - 1
  return (
    <div className="absolute" style={{ left: `${column * 12.5}%`, top: `${row * 12.5}%`, width: '12.5%', height: '12.5%' }} data-testid={testId} data-square={square}>
      <span
        className="absolute right-[-7%] top-[-7%] grid aspect-square w-[30%] place-items-center rounded-full bg-[#111418]/85 ring-1 ring-white/20 shadow-[0_2px_6px_rgb(0_0_0/0.35)] backdrop-blur-[2px]"
        style={{ color: tone, animation: `mate-badge-in 240ms ease-out ${delay}ms both` }}
      >
        <Icon className="size-[60%]" strokeWidth={2.25} fill={Icon === Crown ? 'currentColor' : 'none'} />
      </span>
    </div>
  )
}
