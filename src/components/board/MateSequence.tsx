import type { ReactNode } from 'react'
import type { CheckmateMarks, Color, Square } from '@/chess'
import { useActivePieceTheme } from '@/hooks/useActiveThemes'
import { pieceAssetUrl, pieceCode } from '@/themes'
import { MATE_BEATS, SPRING_SOFT, lineTiming } from './mate.timing'

/**
 * "The King's Collapse": the checkmate sequence over the board, for a real checkmate in the displayed
 * position only. Keyed by the position, so it plays once on entering the mate and is removed when the
 * position changes (stepping back, a retry, a new game).
 *
 * 1. The line: red runs along the squares from the mating piece to the king (ChessBoard paints them
 *    under the pieces), then the king's square turns red.
 * 2. The hit: the king itself turns deep red and trembles, and a crimson ring leaves it.
 * 3. The winner: its square lights emerald with one outward ring, and the king rises a little.
 *
 * Decorative (the status text says checkmate): aria-hidden, no pointer events.
 */
export function MateSequence({ mate, orientation, boardId }: { mate: CheckmateMarks; orientation: Color; boardId: string }) {
  const { hit } = lineTiming(mate.checks)
  return (
    <div aria-hidden="true" className="mate-sequence pointer-events-none absolute inset-0 z-10" data-testid="mate-sequence">
      <PieceMotion boardId={boardId} mate={mate} hit={hit} />

      {/* The hit, kept inside the board */}
      <div className="absolute inset-0 overflow-hidden">
        <At square={mate.loserKing} orientation={orientation} testId="mate-loser">
          <span className="mate-wave" style={{ animationDelay: `${hit}ms` }} />
          <span className="mate-wave mate-wave--echo" style={{ animationDelay: `${hit + 110}ms` }} />
        </At>
      </div>

      {/* The winner */}
      <div className="absolute inset-0 overflow-hidden">
        <At square={mate.winnerKing} orientation={orientation} testId="mate-winner">
          <span className="mate-victor-ring" style={{ animationDelay: `${MATE_BEATS.winnerLight}ms` }} />
        </At>
      </div>
    </div>
  )
}

/**
 * The kings' own pieces. The mated king turns deep red: a red copy of its own image (a mask) laid
 * over it so its inner lines stay (multiplied on a white piece, slightly see-through on a black one); it
 * trembles and sinks a little. The winner rises a little and glows.
 */
function PieceMotion({ boardId, mate, hit }: { boardId: string; mate: CheckmateMarks; hit: number }) {
  const theme = useActivePieceTheme()
  const loser: Color = mate.winner === 'w' ? 'b' : 'w'
  const image = pieceAssetUrl(theme, pieceCode(loser, 'k'))
  const on = (square: Square) => `[data-board-id="${boardId}"] [data-square="${square}"] [data-piece]`
  return (
    <style>
      {`${on(mate.loserKing)} { position: relative; animation: mate-collapse 900ms linear ${hit}ms forwards; transform-origin: 50% 85%; }
${on(mate.loserKing)}::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: ${loser === 'w' ? '#b3001e' : 'rgb(128 0 22 / 0.86)'}; -webkit-mask: url("${image}") center / 100% 100% no-repeat; mask: url("${image}") center / 100% 100% no-repeat; mix-blend-mode: ${loser === 'w' ? 'multiply' : 'normal'}; animation: mate-king-red 360ms ease-out ${hit}ms both; }
${on(mate.winnerKing)} { animation: mate-victor 900ms ${SPRING_SOFT} ${MATE_BEATS.winnerLight}ms forwards; transform-origin: 50% 85%; }`}
    </style>
  )
}

interface Box {
  readonly column: number
  readonly row: number
}

function squareBox(square: Square, orientation: Color): Box {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1])
  return { column: orientation === 'w' ? file : 7 - file, row: orientation === 'w' ? 8 - rank : rank - 1 }
}


function At({ square, orientation, testId, children }: { square: Square; orientation: Color; testId?: string; children: ReactNode }) {
  const box = squareBox(square, orientation)
  return (
    <div
      className="absolute"
      style={{ left: `${box.column * 12.5}%`, top: `${box.row * 12.5}%`, width: '12.5%', height: '12.5%' }}
      data-testid={testId}
      data-square={square}
    >
      {children}
    </div>
  )
}
