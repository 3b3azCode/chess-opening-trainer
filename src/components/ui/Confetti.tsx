import { useMemo } from 'react'

const COLORS = ['#4cd08a', '#f0b04a', '#5aa9ff', '#c084fc', '#f0706a', '#2dd4bf']

/** One-shot celebration burst. Decorative only: hidden from assistive tech and click-through. */
export function Confetti({ pieces = 44 }: { pieces?: number }) {
  const items = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        id: i,
        color: COLORS[i % COLORS.length],
        angle: (i / pieces) * 360 + (i % 3) * 9,
        distance: 240 + ((i * 53) % 320),
        delay: (i % 7) * 25,
        rotate: (i * 97) % 360,
        wide: i % 2 === 0,
      })),
    [pieces],
  )
  return (
    <div aria-hidden="true" className="pointer-events-none fixed left-1/2 top-[38%] z-40 size-0" data-testid="confetti">
      {items.map((p) => (
        <span
          key={p.id}
          className="confetti-piece absolute block"
          style={{
            background: p.color,
            width: p.wide ? 10 : 6,
            height: p.wide ? 6 : 10,
            animationDelay: `${p.delay}ms`,
            ['--dx' as string]: `${Math.cos((p.angle * Math.PI) / 180) * p.distance}px`,
            ['--dy' as string]: `${Math.sin((p.angle * Math.PI) / 180) * p.distance}px`,
            ['--rot' as string]: `${p.rotate + 540}deg`,
          }}
        />
      ))}
    </div>
  )
}
