/**
 * Types of the engine subsystem (src/engine). Framework-free: nothing here imports
 * React, Zustand or DOM-only code.
 *
 * Score conventions (see also score.ts):
 * - `UciScore` is exactly what the engine printed: from the SIDE TO MOVE's point of view.
 * - `WhiteScore` is the normalized application score: from WHITE's point of view.
 *   The UI only ever displays WhiteScore.
 */
import type { Color } from '@/chess'

/** Lifecycle of one EngineService. */
export type EngineStatus = 'idle' | 'loading' | 'ready' | 'analyzing' | 'error' | 'disposed'

/** Verified full-strength Stockfish 19 builds. Lite and ASM builds are never used. */
/** Every build this version of the app ships (same engine, with and without threads). */
export const ENGINE_BUILD_IDS = ['stockfish-19-full-mt', 'stockfish-19-full-st'] as const
export type EngineBuildId = (typeof ENGINE_BUILD_IDS)[number]

export interface EngineBuild {
  readonly id: EngineBuildId
  readonly label: string
  /** Absolute URL of the worker script. */
  readonly scriptUrl: string
  /** Absolute URL of the matching WASM file (NNUE network embedded). */
  readonly wasmUrl: string
  /** Whether the build can use more than one search thread. */
  readonly threaded: boolean
}

// ---------------------------------------------------------------- UCI parsing

export type UciOptionType = 'check' | 'spin' | 'combo' | 'button' | 'string'

export interface UciOption {
  readonly name: string
  readonly type: UciOptionType
  readonly default?: string
  readonly min?: number
  readonly max?: number
  readonly vars?: readonly string[]
}

/** Score as printed by the engine: from the side to move's perspective. */
export type UciScore =
  | { readonly kind: 'cp'; readonly value: number; readonly bound?: ScoreBound }
  | { readonly kind: 'mate'; readonly value: number; readonly bound?: ScoreBound }

/** "lowerbound" / "upperbound" mark a provisional score (aspiration window fail). */
export type ScoreBound = 'lower' | 'upper'

/** Fields of one `info` line. Every field is optional: engines print partial lines. */
export interface UciInfo {
  readonly depth?: number
  readonly seldepth?: number
  readonly multipv?: number
  readonly score?: UciScore
  readonly nodes?: number
  readonly nps?: number
  readonly time?: number
  readonly hashfull?: number
  readonly currmove?: string
  readonly currmovenumber?: number
  readonly pv?: readonly string[]
}

export type UciMessage =
  | { readonly type: 'id'; readonly field: 'name' | 'author'; readonly value: string }
  | { readonly type: 'option'; readonly option: UciOption }
  | { readonly type: 'uciok' }
  | { readonly type: 'readyok' }
  | { readonly type: 'info'; readonly info: UciInfo }
  | { readonly type: 'info-string'; readonly text: string }
  /** `move` is null for "bestmove (none)" (no legal move in the searched position). */
  | { readonly type: 'bestmove'; readonly move: string | null; readonly ponder: string | null }
  | { readonly type: 'unknown'; readonly raw: string }

// ---------------------------------------------------------------- analysis

/** Normalized score from White's perspective. */
export type WhiteScore =
  | { readonly kind: 'cp'; readonly cp: number; readonly bound?: ScoreBound }
  | {
      readonly kind: 'mate'
      /** Moves until mate (>= 0). 0 means the side to move is already mated. */
      readonly moves: number
      readonly winner: Color
      readonly bound?: ScoreBound
    }

/** Identifies the exact position (and history) that a search analyzes. */
export interface AnalysisPosition {
  /** FEN the move list starts from. */
  readonly startFen: string
  /** UCI moves played from startFen to reach the analyzed position. */
  readonly moves: readonly string[]
  /** FEN of the analyzed position (used for side to move and PV conversion). */
  readonly fen: string
  /** Number of legal moves in the analyzed position. */
  readonly legalMoveCount: number
}

export interface SearchLimits {
  /** Search depth in plies. */
  readonly depth?: number
  /** Search time in milliseconds. */
  readonly movetime?: number
  /**
   * Node limit. Unlike a time limit it gives the same result on every machine (single thread,
   * cleared hash), so reviews use it to bound rare slow positions.
   */
  readonly nodes?: number
}

export interface SearchRequest {
  readonly position: AnalysisPosition
  readonly limits: SearchLimits
  readonly multiPv: number
  /**
   * Optional root-move restriction (UCI `searchmoves`): only these legal UCI moves are searched
   * at the root. Used by training move classification to evaluate one played move with the same
   * search settings as the baseline search.
   */
  readonly searchMoves?: readonly string[]
  /**
   * Optional strength limit for THIS search only (Stockfish `UCI_LimitStrength` + `UCI_Elo`,
   * calibrated by the Stockfish team). Only the Play vs Computer opponent sets it; every search
   * without it runs at full strength (the service switches the limit off again).
   */
  readonly limitElo?: number
}

/** One candidate line (one MultiPV entry) of a completed depth. */
export interface CandidateLine {
  /** 1-based MultiPV rank. */
  readonly multipv: number
  readonly depth: number
  readonly seldepth?: number
  readonly score: WhiteScore
  /** Raw engine score (side to move's perspective). */
  readonly rawScore: UciScore
  /** Legal leading part of the engine's PV, in UCI. */
  readonly pvUci: readonly string[]
  /** Same moves in SAN, converted from the analyzed position on a temporary board. */
  readonly pvSan: readonly string[]
  readonly nodes?: number
  readonly nps?: number
  readonly timeMs?: number
}

export interface AnalysisResult {
  /** Internal id of the search that produced this result. */
  readonly searchId: number
  /** Stable key of the analyzed position + history (see positionKey). */
  readonly positionKey: string
  readonly fen: string
  readonly turn: Color
  readonly buildId: EngineBuildId
  readonly engineName: string
  /** Deepest depth for which every expected MultiPV line was reported. */
  readonly depth: number
  readonly targetDepth?: number
  readonly multiPv: number
  /** Candidate lines of `depth`, ordered by MultiPV rank. */
  readonly lines: readonly CandidateLine[]
  readonly bestMove: string | null
  readonly ponder: string | null
  /** true once the engine sent bestmove for this search. */
  readonly complete: boolean
  readonly nodes?: number
  readonly nps?: number
  readonly timeMs?: number
}

export type EngineErrorCode =
  | 'UNSUPPORTED'
  | 'LOAD_FAILED'
  | 'HANDSHAKE_TIMEOUT'
  | 'READY_TIMEOUT'
  | 'SEARCH_TIMEOUT'
  | 'STOP_TIMEOUT'
  | 'WORKER_CRASHED'
  | 'DISPOSED'

export interface EngineError {
  readonly code: EngineErrorCode
  readonly message: string
}

/** Identity reported by the engine during the UCI handshake. */
export interface EngineIdentity {
  readonly name: string
  readonly author: string
  readonly options: ReadonlyMap<string, UciOption>
}

/** Options actually applied to the engine (only those the engine supports). */
export interface AppliedOptions {
  readonly threads: number
  readonly hashMb: number
  readonly multiPv: number
}

export interface EngineState {
  readonly status: EngineStatus
  readonly build: EngineBuild | null
  readonly identity: EngineIdentity | null
  readonly applied: AppliedOptions | null
  readonly error: EngineError | null
  /** Why a threaded build was not used, when the service runs single-threaded. */
  readonly fallbackReason: string | null
}
