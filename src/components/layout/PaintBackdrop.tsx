/**
 * Decorative background for the pages without the 3D pieces: a few wide ink strokes, chalk
 * scratches, a coach's dashed knight path and a chessboard grid fading out of one corner.
 * One static SVG (no animation, no script), so it costs nothing while the engine works.
 * Colours come from the theme tokens: gold and a soft blue, never the green of the main buttons.
 */
export function PaintBackdrop() {
  return (
    <div className="paint-backdrop pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg className="absolute inset-0 size-full" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          {/* Rough, dry-brush edges for the ink strokes. */}
          <filter id="paint-rough" x="-10%" y="-30%" width="120%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.08" numOctaves="3" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="38" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feTurbulence type="fractalNoise" baseFrequency="0.004 0.35" numOctaves="2" seed="3" result="bristles" />
            <feColorMatrix in="bristles" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.3 -0.05" result="bristleMask" />
            <feComposite in="rough" in2="bristleMask" operator="in" result="brushed" />
            <feGaussianBlur in="brushed" stdDeviation="1.2" />
          </filter>
          {/* Chalk: grainy, slightly broken lines. */}
          <filter id="paint-chalk" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="11" result="grain" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 3 -1.1" result="grainMask" />
            <feDisplacementMap in="SourceGraphic" in2="grain" scale="3" result="shaky" />
            <feComposite in="shaky" in2="grainMask" operator="in" />
          </filter>
          <pattern id="paint-squares" width="80" height="80" patternUnits="userSpaceOnUse">
            <rect width="40" height="40" fill="currentColor" />
            <rect x="40" y="40" width="40" height="40" fill="currentColor" />
          </pattern>
          <radialGradient id="paint-board-fade" cx="100%" cy="100%" r="75%">
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="paint-board-mask">
            <rect width="1600" height="1000" fill="url(#paint-board-fade)" />
          </mask>
          <marker id="paint-arrowhead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M1 1 L9 5 L1 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        </defs>

        {/* A chessboard grid that fades out of the bottom corner. */}
        <g className="paint-board" mask="url(#paint-board-mask)">
          <rect x="1000" y="520" width="640" height="520" fill="url(#paint-squares)" transform="rotate(-8 1300 800)" />
        </g>

        {/* Wide ink strokes. */}
        <g filter="url(#paint-rough)" fill="none" strokeLinecap="round">
          <path className="paint-gold" d="M880 -30 C 1080 60, 1250 40, 1400 130 S 1600 260, 1690 250" strokeWidth="80" />
          <path className="paint-blue" d="M-80 860 C 240 780, 470 930, 820 850 S 1200 760, 1500 830" strokeWidth="90" />
          <path className="paint-ink" d="M1180 -40 C 1250 180, 1120 330, 1260 520" strokeWidth="46" />
        </g>

        {/* Chalk scratches and a coach's sketch. */}
        <g className="paint-chalk" filter="url(#paint-chalk)" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M120 360 l 170 -26 M138 382 l 150 -20 M160 404 l 110 -14" strokeWidth="3" />
          <path d="M1390 300 l 90 70 M1376 322 l 84 64 M1362 346 l 60 46" strokeWidth="3" />
          <path d="M1420 640 l 40 -8 M1470 630 l 26 -6" strokeWidth="2.5" />
          {/* Knight path: two squares up, one across. */}
          <path d="M1380 820 L 1380 700 Q 1380 680 1400 680 L 1460 680" strokeWidth="4" strokeDasharray="14 12" markerEnd="url(#paint-arrowhead)" />
          <circle cx="1460" cy="190" r="44" strokeWidth="4" />
          <path d="M1440 200 l 14 14 l 26 -32" strokeWidth="4" />
          <path d="M1240 470 q 60 -40 120 0" strokeWidth="3" />
        </g>
      </svg>
    </div>
  )
}
