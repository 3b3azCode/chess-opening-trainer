/**
 * SVG overlay that draws arrows and circles above the pieces (pointer-transparent, so every
 * click and drag still reaches the board). Each owner is one group with the style's opacity:
 * shapes inside a group overlap without darkening, and layers never mix.
 */
import type { AnnotationStyle } from '@/themes/annotation-style'
import type { AnnotationLayer, Point } from './annotation.shapes'

const pt = (p: Point): string => `${p.x.toFixed(4)},${p.y.toFixed(4)}`

export function BoardAnnotations({ layers, style }: { layers: readonly AnnotationLayer[]; style: AnnotationStyle }) {
  if (layers.length === 0) return null
  return (
    <svg
      className="pointer-events-none absolute inset-0 z-[5] size-full"
      viewBox="0 0 8 8"
      aria-hidden="true"
      data-testid="board-annotations"
    >
      {layers.map((layer) => (
        <g key={layer.owner} data-owner={layer.owner} opacity={style.opacity}>
          {layer.circles.map((circle) => (
            <circle
              key={circle.key}
              data-square={circle.key}
              cx={circle.center.x}
              cy={circle.center.y}
              r={circle.radius}
              fill="none"
              stroke={style.colors[circle.color]}
              strokeWidth={style.circleWidth}
            />
          ))}
          {layer.arrows.map((arrow) => {
            const color = style.colors[arrow.color]
            return (
              <g key={arrow.key} data-arrow={arrow.key}>
                <line
                  x1={arrow.start.x}
                  y1={arrow.start.y}
                  x2={arrow.shaftEnd.x}
                  y2={arrow.shaftEnd.y}
                  stroke={color}
                  strokeWidth={style.arrowWidth}
                  strokeLinecap="round"
                />
                <polygon points={arrow.head.map(pt).join(' ')} fill={color} stroke={color} strokeWidth={style.arrowWidth * 0.22} strokeLinejoin="round" />
              </g>
            )
          })}
        </g>
      ))}
    </svg>
  )
}
