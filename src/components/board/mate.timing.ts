/**
 * "The Fallen King": the timing of the checkmate sequence, about 1.1 s in all, shared by the board
 * (square light, the king's tremble) and the crown badges. Under prefers-reduced-motion the global
 * rule cuts every animation to its end state, so only the final static marks show.
 */
export const MATE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** A small, controlled overshoot for the victory crown. */
export const MATE_SPRING = "cubic-bezier(0.34, 1.45, 0.64, 1)";

export interface MateTimeline {
  readonly tremble: { readonly delay: number; readonly duration: number };
  readonly loserGlow: { readonly delay: number; readonly duration: number };
  /** Delay of each blocked square, in the order given. */
  readonly blocked: readonly number[];
  readonly blockedDuration: number;
  readonly brokenCrown: { readonly delay: number; readonly duration: number };
  readonly winner: { readonly delay: number; readonly duration: number };
  readonly victoryCrown: { readonly delay: number; readonly duration: number };
}

/** The blocked squares share a fixed window, so the whole sequence stays near 1.1 s however many there are. */
export function mateTimeline(blockedCount: number): MateTimeline {
  const step = blockedCount > 1 ? Math.min(70, 300 / (blockedCount - 1)) : 0;
  return {
    tremble: { delay: 0, duration: 340 },
    loserGlow: { delay: 0, duration: 420 },
    blocked: Array.from({ length: blockedCount }, (_, index) =>
      Math.round(180 + index * step),
    ),
    blockedDuration: 260,
    brokenCrown: { delay: 360, duration: 380 },
    winner: { delay: 600, duration: 520 },
    victoryCrown: { delay: 780, duration: 380 },
  };
}
