import { useId } from 'react'
import { formatScore, whiteShare } from '@/engine'
import type { WhiteScore } from '@/engine'
import { useI18n } from '@/i18n'
import type { ReviewedMove } from '@/review/review.types'
import { categoryColor } from '@/features/review/reviewView'

interface EvalGraphProps {
  /** Evaluation after k plies (index 0 = start), White perspective. null = not available yet. */
  evals: readonly (WhiteScore | null)[]
  moves: readonly ReviewedMove[]
  /** Original ply currently shown (0 = start). */
  currentPly: number
  /** true while the displayed position is inside a variation (indicator shows the branch point). */
  inVariation?: boolean
  onSelect: (ply: number) => void
  height?: number
}

const WIDTH = 400
const MARKED = new Set(['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder'])

/**
 * Compact evaluation graph of the ORIGINAL game from real engine evaluations (White's view).
 * The vertical scale is the same bounded visual mapping as the evaluation bar (whiteShare), so
 * extreme scores flatten instead of exploding; it is not a win probability. Variation analysis
 * is never drawn here. Click (or use the arrow keys) to jump to a position.
 */
export function EvalGraph({ evals, moves, currentPly, inVariation = false, onSelect, height = 64 }: EvalGraphProps) {
  const { m } = useI18n()
  const id = useId()
  const total = Math.max(1, evals.length - 1)
  const x = (ply: number): number => (ply / total) * WIDTH
  const y = (score: WhiteScore): number => (1 - whiteShare(score)) * height

  // One polyline segment per run of available evaluations.
  const segments: { ply: number; score: WhiteScore }[][] = []
  let run: { ply: number; score: WhiteScore }[] = []
  evals.forEach((score, ply) => {
    if (score === null) {
      if (run.length > 0) segments.push(run)
      run = []
    } else run.push({ ply, score })
  })
  if (run.length > 0) segments.push(run)

  const areaPath = (points: { ply: number; score: WhiteScore }[]): string => {
    const first = points[0]
    const last = points[points.length - 1]
    if (first === undefined || last === undefined) return ''
    return `M${x(first.ply).toFixed(1)},${height} L${linePath(points).slice(1)} L${x(last.ply).toFixed(1)},${height} Z`
  }
  const linePath = (points: { ply: number; score: WhiteScore }[]): string =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.ply).toFixed(1)},${y(p.score).toFixed(1)}`).join(' ')

  const select = (clientX: number, rect: DOMRect): void => {
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    onSelect(Math.round(ratio * total))
  }

  return (
    <div>
      <svg
        role="slider"
        tabIndex={0}
        aria-label={m.review.moves.graphAria}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={currentPly}
        aria-valuetext={m.review.moves.graphPoint(currentPly, evals[currentPly] === null || evals[currentPly] === undefined ? '—' : formatScore(evals[currentPly] as WhiteScore))}
        data-testid="eval-graph"
        viewBox={`0 0 ${WIDTH} ${height}`}
        preserveAspectRatio="none"
        className="block w-full cursor-pointer overflow-hidden rounded-md bg-[#2b303a] ring-1 ring-fg/10 focus-visible:outline-2 focus-visible:outline-secondary"
        style={{ height }}
        onClick={(event) => select(event.clientX, event.currentTarget.getBoundingClientRect())}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') onSelect(Math.max(0, currentPly - 1))
          else if (event.key === 'ArrowRight') onSelect(Math.min(total, currentPly + 1))
          else return
          event.preventDefault()
        }}
      >
        <defs>
          <clipPath id={`${id}-clip`}>
            <rect x="0" y="0" width={WIDTH} height={height} />
          </clipPath>
          <linearGradient id={`${id}-fill`} x2="0" y2="1">
            <stop stopColor="#f4f6f9" />
            <stop offset="1" stopColor="#d3d9e2" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${id}-clip)`}>
          {segments.map((points, index) => (
            <path key={`a${index}`} d={areaPath(points)} fill={`url(#${id}-fill)`} />
          ))}
          <line x1="0" x2={WIDTH} y1={height / 2} y2={height / 2} stroke="#7f8898" strokeOpacity="0.7" strokeDasharray="3 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {segments.map((points, index) => (
            <path key={`l${index}`} d={linePath(points)} fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          ))}
          <line
            data-testid="graph-current"
            x1={x(currentPly)}
            x2={x(currentPly)}
            y1="0"
            y2={height}
            stroke="#2f9e68"
            strokeWidth="2"
            strokeDasharray={inVariation ? '3 3' : undefined}
            vectorEffect="non-scaling-stroke"
          />
        </g>
      </svg>
      {/* Markers are HTML so they keep a round shape despite the stretched SVG viewBox. */}
      <div className="relative -mt-px" style={{ height: 0 }}>
        {moves
          .filter((move) => MARKED.has(move.category))
          .map((move) => {
            const score = evals[move.ply]
            if (score === null || score === undefined) return null
            return (
              <span
                key={move.ply}
                aria-hidden="true"
                data-testid="graph-marker"
                data-ply={move.ply}
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
                style={{ left: `${(move.ply / total) * 100}%`, top: Math.min(-7, Math.max(7 - height, -height + y(score))), backgroundColor: categoryColor(move.category) }}
              />
            )
          })}
      </div>
    </div>
  )
}
