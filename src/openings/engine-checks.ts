/**
 * Recorded engine checks (generated offline by scripts/verify-engine-claims.mjs).
 * The app never fabricates these numbers: it only shows what the script recorded,
 * together with the engine, network, depth and perspective it used.
 */
import caroKannChecks from './data/caro-kann/engine-checks.json'
import italianGameChecks from './data/italian-game/engine-checks.json'
import sicilianNajdorfChecks from './data/sicilian-najdorf/engine-checks.json'

export interface EngineCheckRecord {
  readonly lineId: string
  readonly label: string
  readonly claim: string
  readonly fen: string
  readonly key: string
  readonly depth: number
  readonly perspective: 'white'
  /** Centipawns from White's point of view (null for mate or terminal positions). */
  readonly scoreCp: number | null
  /** Mate in N from White's point of view (negative: Black mates); 0 when already mate. */
  readonly mate: number | null
  readonly terminal: string | null
  readonly bestMove: string | null
  readonly pv: readonly string[]
}

export interface EngineChecksFile {
  readonly generatedBy: string
  readonly generatedAt: string
  readonly dataVersion: string
  readonly engine: {
    readonly name: string | null
    readonly nnue: readonly string[]
    readonly build: string
    readonly hashMb: number
    readonly threads: number
  }
  readonly checkDepth: number
  readonly checks: readonly EngineCheckRecord[]
}

const FILES: Readonly<Record<string, EngineChecksFile>> = {
  'italian-game': italianGameChecks as unknown as EngineChecksFile,
  'caro-kann': caroKannChecks as unknown as EngineChecksFile,
  'sicilian-najdorf': sicilianNajdorfChecks as unknown as EngineChecksFile,
}

export function getEngineChecks(openingId: string): EngineChecksFile | null {
  return FILES[openingId] ?? null
}

export function findEngineCheck(openingId: string, lineId: string, label: string): EngineCheckRecord | null {
  return getEngineChecks(openingId)?.checks.find((check) => check.lineId === lineId && check.label === label) ?? null
}

/** "+0.92", "-2.76", "Mate in 3 (White)", "Checkmate". */
export function formatEngineScore(check: Pick<EngineCheckRecord, 'scoreCp' | 'mate' | 'terminal'>): string {
  if (check.terminal === 'white-mates') return 'Checkmate (White wins)'
  if (check.terminal === 'black-mates') return 'Checkmate (Black wins)'
  if (check.terminal === 'stalemate') return 'Stalemate'
  if (check.mate !== null) return `Mate in ${Math.abs(check.mate)} for ${check.mate > 0 ? 'White' : 'Black'}`
  if (check.scoreCp === null) return 'No score'
  const pawns = check.scoreCp / 100
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`
}
