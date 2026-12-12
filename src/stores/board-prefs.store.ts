/**
 * Board preferences edited in Settings: board colors, piece set, coordinates and legal-move dots.
 * One key ("cot.board"); anything unknown or damaged in storage falls back to the default.
 */
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { DEFAULT_BOARD_THEME_ID, DEFAULT_PIECE_THEME_ID, isBoardThemeId, isPieceThemeId } from '@/themes'
import type { BoardThemeId, PieceThemeId } from '@/themes'

export const BOARD_PREFS_KEY = 'cot.board'

export interface BoardPrefs {
  readonly boardTheme: BoardThemeId
  readonly pieceTheme: PieceThemeId
  readonly coordinates: boolean
  readonly legalMoves: boolean
}

export const DEFAULT_BOARD_PREFS: BoardPrefs = {
  boardTheme: DEFAULT_BOARD_THEME_ID,
  pieceTheme: DEFAULT_PIECE_THEME_ID,
  coordinates: true,
  legalMoves: true,
}

export function parseBoardPrefs(text: string | null): BoardPrefs {
  let raw: Record<string, unknown> = {}
  try {
    raw = (JSON.parse(text ?? '{}') ?? {}) as Record<string, unknown>
  } catch {
    // Damaged entry: defaults below.
  }
  return {
    boardTheme: isBoardThemeId(raw.boardTheme) ? raw.boardTheme : DEFAULT_BOARD_PREFS.boardTheme,
    pieceTheme: isPieceThemeId(raw.pieceTheme) ? raw.pieceTheme : DEFAULT_BOARD_PREFS.pieceTheme,
    coordinates: typeof raw.coordinates === 'boolean' ? raw.coordinates : DEFAULT_BOARD_PREFS.coordinates,
    legalMoves: typeof raw.legalMoves === 'boolean' ? raw.legalMoves : DEFAULT_BOARD_PREFS.legalMoves,
  }
}

function read(): BoardPrefs {
  try {
    return parseBoardPrefs(window.localStorage.getItem(BOARD_PREFS_KEY))
  } catch {
    return DEFAULT_BOARD_PREFS
  }
}

interface BoardPrefsState {
  readonly prefs: BoardPrefs
  readonly setPrefs: (patch: Partial<BoardPrefs>) => void
}

export const boardPrefsStore = createStore<BoardPrefsState>()((set, get) => ({
  prefs: read(),
  setPrefs: (patch) => {
    const prefs = { ...get().prefs, ...patch }
    try {
      window.localStorage.setItem(BOARD_PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // Storage unavailable: the choice still applies for this visit.
    }
    set({ prefs })
  },
}))

// Another tab changed them: take its values, so the next change here does not write old ones back.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === BOARD_PREFS_KEY) boardPrefsStore.setState({ prefs: read() })
  })
}

export function useBoardPrefs<T>(selector: (prefs: BoardPrefs) => T): T {
  return useStore(boardPrefsStore, (state) => selector(state.prefs))
}
