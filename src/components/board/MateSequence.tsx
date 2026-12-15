import { useId } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { CheckmateMarks, Color, Square } from '@/chess'
import { MATE_BEATS, SPRING_FIRM, SPRING_SOFT, escapeDelays } from './mate.timing'

/**
 * "The King's Collapse": the checkmate sequence drawn over the board, for a real checkmate in the
 * displayed position only. Keyed by the position, so it plays once on entering the mate and is
 * removed when the position changes (stepping back, a retry, a new game).
 *
 * 1. Impact: a crimson shockwave leaves the mated king, which trembles, sinks and loses its colour.
 * 2. Its empty escape squares the winner attacks lock on one after another, clockwise: crimson
 *    corner brackets and a struck-out mark, line work only, so the board colour never turns muddy.
 * 3. A crown falls onto the mated king and cracks apart.
 * 4. The winner's square lights emerald with one outward ring, the king rises a little, and a golden
 *    crown springs up beside it, then catches the light once.
 *
 * Decorative (the status text says checkmate): aria-hidden, no pointer events.
 */
export function MateSequence({ mate, orientation, boardId }: { mate: CheckmateMarks; orientation: Color; boardId: string }) {
  const loser = squareBox(mate.loserKing, orientation)
  const escapes = orderClockwise(mate.blockedSquares, loser, orientation)
  const delays = escapeDelays(escapes.length)
  return (
    <div aria-hidden="true" className="mate-sequence pointer-events-none absolute inset-0 z-10" data-testid="mate-sequence">
      <PieceMotion boardId={boardId} mate={mate} />

      {/* 1. Impact, kept inside the board */}
      <div className="absolute inset-0 overflow-hidden">
        <At square={mate.loserKing} orientation={orientation}>
          <span className="mate-flash" />
          <span className="mate-wave" style={{ animationDelay: `${MATE_BEATS.shockwave}ms` }} />
          <span className="mate-wave mate-wave--echo" style={{ animationDelay: `${MATE_BEATS.shockwave + 110}ms` }} />
        </At>
      </div>

      {/* 2. The trap */}
      {escapes.map((square, index) => (
        <At key={square} square={square} orientation={orientation} testId="mate-escape">
          <EscapeMark delay={delays[index] ?? MATE_BEATS.escapeStart} />
        </At>
      ))}
      <At square={mate.loserKing} orientation={orientation} testId="mate-loser">
        <LoserFrame />
        <Emblem side="defeat" at={loser} style={{ animation: `mate-emblem-fall 620ms ${SPRING_FIRM} ${MATE_BEATS.defeatEmblem}ms both` }}>
          <DefeatCrown />
        </Emblem>
      </At>

      {/* 4. The winner */}
      <div className="absolute inset-0 overflow-hidden">
        <At square={mate.winnerKing} orientation={orientation}>
          <span className="mate-victor-ring" style={{ animationDelay: `${MATE_BEATS.winnerLight}ms` }} />
        </At>
      </div>
      <At square={mate.winnerKing} orientation={orientation} testId="mate-winner">
        <Emblem side="victory" at={squareBox(mate.winnerKing, orientation)} style={{ animation: `mate-emblem-rise 820ms ${SPRING_SOFT} ${MATE_BEATS.victoryEmblem}ms both` }}>
          <VictoryCrown />
        </Emblem>
      </At>
    </div>
  )
}

/** The kings' own pieces: the mated king collapses, the winner rises a little and glows. */
function PieceMotion({ boardId, mate }: { boardId: string; mate: CheckmateMarks }) {
  const on = (square: Square) => `[data-board-id="${boardId}"] [data-square="${square}"] [data-piece]`
  return (
    <style>
      {`${on(mate.loserKing)} { animation: mate-collapse ${MATE_BEATS.collapseDuration}ms linear ${MATE_BEATS.collapse}ms forwards; transform-origin: 50% 85%; }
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

/** Clockwise on screen, starting straight above the king. */
function orderClockwise(squares: readonly Square[], center: Box, orientation: Color): Square[] {
  const angle = (square: Square) => {
    const box = squareBox(square, orientation)
    const turn = Math.atan2(box.column - center.column, center.row - box.row)
    return turn < 0 ? turn + 2 * Math.PI : turn
  }
  return [...squares].sort((a, b) => angle(a) - angle(b))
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

const BRACKETS = 'M7 29 V7 H29 M71 7 H93 V29 M93 71 V93 H71 M29 93 H7 V71'

function EscapeMark({ delay }: { delay: number }) {
  return (
    <svg viewBox="0 0 100 100" className="mate-escape absolute inset-0 size-full overflow-visible" style={{ '--d': `${delay}ms` } as CSSProperties}>
      <path className="mate-escape__brackets" d={BRACKETS} />
      <path className="mate-escape__cross" d="M41 41 L59 59 M59 41 L41 59" pathLength={1} />
    </svg>
  )
}

function LoserFrame() {
  return (
    <svg viewBox="0 0 100 100" className="mate-loser-frame absolute inset-0 size-full overflow-visible">
      <rect x="4" y="4" width="92" height="92" rx="4" />
      <path d="M4 26 V4 H26 M74 4 H96 V26 M96 74 V96 H74 M26 96 H4 V74" />
    </svg>
  )
}

/** On the square's top right corner, or the inner corner when the king stands on the board's edge. */
function Emblem({ side, at, style, children }: { side: 'victory' | 'defeat'; at: Box; style: CSSProperties; children: ReactNode }) {
  const corner = `${at.row === 0 ? 'mate-emblem--low' : ''} ${at.column === 7 ? 'mate-emblem--left' : ''}`
  return (
    <span className={`mate-emblem mate-emblem--${side} ${corner}`} style={style}>
      {children}
    </span>
  )
}

const CROWN = 'M10 40 L6 16 L20 28 L32 8 L44 28 L58 16 L54 40 Z'
const CROWN_LEFT = 'M10 40 L6 16 L20 28 L32 8 L32 40 Z'
const CROWN_RIGHT = 'M32 8 L44 28 L58 16 L54 40 L32 40 Z'
const BAND = 'M8.6 40.6 H55.4 L53.6 48.4 H10.4 Z'
const TIP_JEWELS = ['M6 9.6 L8.6 13.2 L6 16.8 L3.4 13.2 Z', 'M32 1.6 L34.8 5.4 L32 9.2 L29.2 5.4 Z', 'M58 9.6 L60.6 13.2 L58 16.8 L55.4 13.2 Z']

/** A faceted golden crown with an emerald set in its band. Original artwork. */
function VictoryCrown() {
  const id = useId()
  const url = (name: string) => `url(#${id}-${name})`
  return (
    <svg viewBox="0 0 64 52" className="block size-full overflow-visible" data-icon="victory-crown">
      <defs>
        <linearGradient id={`${id}-lit`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#fffbea" />
          <stop offset="0.38" stopColor="#fcd970" />
          <stop offset="1" stopColor="#d98e1c" />
        </linearGradient>
        <linearGradient id={`${id}-shade`} x1="1" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#f6c543" />
          <stop offset="1" stopColor="#a8640f" />
        </linearGradient>
        <linearGradient id={`${id}-band`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2b737" />
          <stop offset="1" stopColor="#87510c" />
        </linearGradient>
        <linearGradient id={`${id}-gem`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a7f3d0" />
          <stop offset="0.5" stopColor="#10b981" />
          <stop offset="1" stopColor="#065f46" />
        </linearGradient>
        <clipPath id={`${id}-shape`}>
          <path d={CROWN} />
          <path d={BAND} />
        </clipPath>
      </defs>
      <path d={CROWN_LEFT} fill={url('lit')} />
      <path d={CROWN_RIGHT} fill={url('shade')} />
      <path d="M20 28 L22.5 40 M44 28 L41.5 40 M32 8 L32 40" stroke="#7a4a0c" strokeOpacity="0.35" strokeWidth="0.9" fill="none" />
      <path d={BAND} fill={url('band')} stroke="#4a2a05" strokeWidth="1.2" strokeLinejoin="round" />
      <path d={CROWN} fill="none" stroke="#4a2a05" strokeWidth="1.3" strokeLinejoin="round" />
      {TIP_JEWELS.map((d) => (
        <path key={d} d={d} fill="#fff6d8" stroke="#4a2a05" strokeWidth="1" strokeLinejoin="round" />
      ))}
      <path d="M32 40.9 L36.4 44.5 L32 48.1 L27.6 44.5 Z" fill={url('gem')} stroke="#053b2c" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M30.2 43.4 L32 42 L33.2 43" stroke="#ecfdf5" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      <circle cx="18.5" cy="44.5" r="1.5" fill="#fff6d8" stroke="#4a2a05" strokeWidth="0.7" />
      <circle cx="45.5" cy="44.5" r="1.5" fill="#fff6d8" stroke="#4a2a05" strokeWidth="0.7" />
      <g clipPath={url('shape')}>
        <rect className="mate-shine" x="-24" y="-4" width="9" height="60" fill="#ffffff" style={{ animationDelay: `${MATE_BEATS.shine}ms` }} />
      </g>
    </svg>
  )
}

/** The same crown in dark iron, its crimson gem shattered, the crown split along a crack. */
function DefeatCrown() {
  const id = useId()
  const url = (name: string) => `url(#${id}-${name})`
  const crack = '32,8 30.2,15 33.6,22 29.8,30.5 33.4,40.6 31.6,48.4'
  const crackBack = crack.split(' ').reverse().join(' ')
  const crown = (
    <>
      <path d={CROWN_LEFT} fill={url('iron')} />
      <path d={CROWN_RIGHT} fill={url('ironShade')} />
      <path d={BAND} fill={url('band')} stroke="#ff4d6a" strokeOpacity="0.85" strokeWidth="1.1" strokeLinejoin="round" />
      <path d={CROWN} fill="none" stroke="#ff4d6a" strokeOpacity="0.85" strokeWidth="1.2" strokeLinejoin="round" />
      <path d={TIP_JEWELS[0]} fill="#2a2f37" stroke="#ff4d6a" strokeOpacity="0.85" strokeWidth="0.9" />
      <path d={TIP_JEWELS[2]} fill="#2a2f37" stroke="#ff4d6a" strokeOpacity="0.85" strokeWidth="0.9" />
      <path d="M32 40.9 L36.4 44.5 L32 48.1 L27.6 44.5 Z" fill={url('gem')} stroke="#3b0710" strokeWidth="0.9" strokeLinejoin="round" />
    </>
  )
  return (
    <svg viewBox="0 0 64 52" className="block size-full overflow-visible" data-icon="broken-crown">
      <defs>
        <linearGradient id={`${id}-iron`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#9aa3b0" />
          <stop offset="1" stopColor="#2b3038" />
        </linearGradient>
        <linearGradient id={`${id}-ironShade`} x1="1" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#6b7380" />
          <stop offset="1" stopColor="#1c2026" />
        </linearGradient>
        <linearGradient id={`${id}-band`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a4048" />
          <stop offset="1" stopColor="#111317" />
        </linearGradient>
        <linearGradient id={`${id}-gem`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8095" />
          <stop offset="0.5" stopColor="#e11d48" />
          <stop offset="1" stopColor="#5f0a1c" />
        </linearGradient>
        <clipPath id={`${id}-left`}>
          <polygon points={`0,-4 32,-4 ${crack} 31.6,56 0,56`} />
        </clipPath>
        <clipPath id={`${id}-right`}>
          <polygon points={`32,-4 64,-4 64,56 31.6,56 ${crackBack}`} />
        </clipPath>
      </defs>
      <g className="mate-crack-left" clipPath={url('left')} style={{ animationDelay: `${MATE_BEATS.defeatCrack}ms` }}>
        {crown}
      </g>
      <g className="mate-crack-right" clipPath={url('right')} style={{ animationDelay: `${MATE_BEATS.defeatCrack}ms` }}>
        {crown}
      </g>
      <polyline className="mate-crack-glow" points={crack} style={{ animationDelay: `${MATE_BEATS.defeatCrack}ms` }} />
      <path className="mate-shard" d="M36.5 19 L40.5 22.5 L36 25.5 Z" fill="#4b525c" stroke="#ff4d6a" strokeWidth="0.7" style={{ animationDelay: `${MATE_BEATS.defeatCrack}ms` }} />
    </svg>
  )
}

