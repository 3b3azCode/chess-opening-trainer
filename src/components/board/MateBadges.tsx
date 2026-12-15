import { useId, useMemo } from "react";
import type { ReactNode } from "react";
import { useStore } from "zustand";
import type { StoreApi } from "zustand/vanilla";
import { checkmateMarks } from "@/chess";
import type { Color, Square } from "@/chess";
import type { ChessStore } from "@/stores/chess.store";
import { MATE_EASE, MATE_SPRING, mateTimeline } from "./mate.timing";

/**
 * The crowns of a checkmate shown on the board: a golden crown on green for the winner's king, a
 * broken crown on crimson for the mated king. Only for a real checkmate in the displayed position,
 * so stepping back, a retry or a new game removes them. Decorative (the status text says
 * checkmate); never takes pointer events.
 */
export function MateBadges({ store }: { store: StoreApi<ChessStore> }) {
  const fen = useStore(store, (s) => s.snapshot.fen);
  const isMate = useStore(
    store,
    (s) => s.snapshot.status.status === "checkmate",
  );
  const orientation = useStore(store, (s) => s.orientation);
  const mate = useMemo(
    () => (isMate ? checkmateMarks(fen) : null),
    [isMate, fen],
  );
  if (mate === null) return null;
  const timeline = mateTimeline(mate.blockedSquares.length);
  return (
    <div
      key={fen}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      data-testid="mate-badges"
    >
      <Badge
        square={mate.loserKing}
        orientation={orientation}
        testId="mate-loser"
        animation={`mate-crown-fall ${timeline.brokenCrown.duration}ms ${MATE_EASE} ${timeline.brokenCrown.delay}ms both`}
      >
        <BrokenCrown />
      </Badge>
      <Badge
        square={mate.winnerKing}
        orientation={orientation}
        testId="mate-winner"
        animation={`mate-crown-rise ${timeline.victoryCrown.duration}ms ${MATE_SPRING} ${timeline.victoryCrown.delay}ms both`}
      >
        <VictoryCrown />
      </Badge>
    </div>
  );
}

function Badge({
  square,
  orientation,
  testId,
  animation,
  children,
}: {
  square: Square;
  orientation: Color;
  testId: string;
  animation: string;
  children: ReactNode;
}) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const column = orientation === "w" ? file : 7 - file;
  const row = orientation === "w" ? 8 - rank : rank - 1;
  return (
    <div
      className="absolute"
      style={{
        left: `${column * 12.5}%`,
        top: `${row * 12.5}%`,
        width: "12.5%",
        height: "12.5%",
      }}
      data-testid={testId}
      data-square={square}
    >
      <span
        className="absolute right-[-9%] top-[-9%] block aspect-square w-[36%] drop-shadow-[0_2px_4px_rgb(0_0_0/0.4)]"
        style={{ animation }}
      >
        {children}
      </span>
    </div>
  );
}

const CROWN =
  "M5 16.6 L3.6 8.4 L8.3 11.6 L12 5.6 L15.7 11.6 L20.4 8.4 L19 16.6 Z";
const BAND = { x: 5, y: 17.4, width: 14, height: 2.2, rx: 0.8 };
/** Keeps the crown well inside the disc. */
const INSET = "translate(12 12.6) scale(0.72) translate(-12 -12.6)";

/** A golden crown on an emerald disc. */
function VictoryCrown() {
  const id = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      className="block size-full"
      data-icon="victory-crown"
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#22c55e" />
          <stop offset="1" stopColor="#15803d" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="0.45" stopColor="#fcd34d" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="11.25"
        fill={`url(#${id}-bg)`}
        stroke="#ffffff"
        strokeOpacity="0.9"
        strokeWidth="1.5"
      />
      <g
        transform={INSET}
        fill={`url(#${id}-gold)`}
        stroke="#78350f"
        strokeWidth="0.7"
        strokeLinejoin="round"
      >
        <path d={CROWN} />
        <rect {...BAND} />
        <circle cx="3.6" cy="8.4" r="1.15" />
        <circle cx="12" cy="5.6" r="1.25" />
        <circle cx="20.4" cy="8.4" r="1.15" />
      </g>
    </svg>
  );
}

/** The same crown, cracked in two, the right half fallen, on a crimson disc. */
function BrokenCrown() {
  const id = useId();
  const crack = "12,4 11,9.2 12.9,12.4 11.3,15.4 12.4,21";
  return (
    <svg
      viewBox="0 0 24 24"
      className="block size-full"
      data-icon="broken-crown"
    >
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ef4444" />
          <stop offset="1" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#fecaca" />
        </linearGradient>
        <clipPath id={`${id}-left`}>
          <polygon points={`0,0 12,0 ${crack} 12,24 0,24`} />
        </clipPath>
        <clipPath id={`${id}-right`}>
          <polygon
            points={`12,0 24,0 24,24 12,24 ${crack.split(" ").reverse().join(" ")}`}
          />
        </clipPath>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="11.25"
        fill={`url(#${id}-bg)`}
        stroke="#ffffff"
        strokeOpacity="0.9"
        strokeWidth="1.5"
      />
      <g transform={INSET}>
        {(["left", "right"] as const).map((half) => (
          <g
            key={half}
            clipPath={`url(#${id}-${half})`}
            transform={
              half === "right"
                ? "translate(0.7 0.9) rotate(7 12.4 19.6)"
                : "translate(-0.6 0)"
            }
          >
            <g
              fill={`url(#${id}-metal)`}
              stroke="#7f1d1d"
              strokeWidth="0.7"
              strokeLinejoin="round"
            >
              <path d={CROWN} />
              <rect {...BAND} />
              <circle cx="3.6" cy="8.4" r="1.15" />
              <circle cx="20.4" cy="8.4" r="1.15" />
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}
