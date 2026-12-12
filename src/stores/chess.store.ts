/**
 * Chess interaction store: a presentation bridge between the UI and ChessService.
 *
 * - ChessService stays the single rules authority and source of truth for the game.
 *   This store never decides legality; it forwards requests and keeps the returned
 *   immutable snapshot.
 * - It adds only interaction state: selection, legal targets of the selection,
 *   pending promotion, orientation, annotations and the latest user-facing error.
 * - Chess state is intentionally NOT persisted.
 */
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'
import { ChessService, findKingSquare } from '@/chess'
import type {
  ChessError,
  ChessResult,
  Color,
  GameSnapshot,
  LegalMove,
  MoveInput,
  MoveTreeView,
  PromotionPiece,
  Square,
} from '@/chess'
import { onStorageScopeChange, storageScope } from '@/storage/storage-scope'
import type {
  Annotation,
  AnnotationColor,
  AnnotationOwner,
} from '@/types/annotation.types'

export interface PendingPromotion {
  readonly from: Square
  readonly to: Square
  readonly color: Color
}

/** Outcome of a move attempt, e.g. for a drag-and-drop handler. */
export type MoveAttempt = 'moved' | 'promotion-pending' | 'rejected'

export interface ChessStoreState {
  readonly snapshot: GameSnapshot
  readonly selectedSquare: Square | null
  /** Legal moves from the selected square (empty when nothing is selected). */
  readonly legalTargets: readonly LegalMove[]
  readonly pendingPromotion: PendingPromotion | null
  readonly orientation: Color
  readonly annotations: readonly Annotation[]
  /** King square of the side to move when it is in check (displayed position). */
  readonly checkSquare: Square | null
  readonly lastError: ChessError | null
  /**
   * The latest move the USER committed through this store (not navigation, imports or session
   * moves). Classification trackers watch it so only played moves are classified.
   */
  readonly lastCommit: { readonly nodeId: string; readonly seq: number } | null
}

export interface ChessStoreActions {
  /** Click-to-move: select a piece, move to a legal target, or deselect. */
  selectSquare: (square: Square) => void
  clearSelection: () => void
  /** Attempts a move. A legal promotion opens the pending-promotion state instead. */
  tryMove: (from: Square, to: Square) => MoveAttempt
  confirmPromotion: (piece: PromotionPiece) => boolean
  cancelPromotion: () => void

  undo: () => void
  redo: () => void
  restart: () => void
  newGame: () => void
  loadFen: (fen: string) => boolean
  loadPgn: (pgn: string) => boolean
  exportPgn: (mode?: 'selected-line' | 'main-line' | 'with-variations') => string

  /** Immutable view of the whole move tree (all variations). */
  getTree: () => MoveTreeView
  /** Makes the line through a move-tree node active and shows its position. */
  goToNode: (id: string) => void
  /** Deletes a user-created variation (never the main line). Returns false when refused. */
  deleteBranch: (id: string) => boolean

  goTo: (index: number) => void
  goToStart: () => void
  goToPrevious: () => void
  goToNext: () => void
  goToLive: () => void

  flipBoard: () => void
  setOrientation: (orientation: Color) => void

  /** Draws the user arrow, or removes it if the same arrow already exists. */
  toggleUserArrow: (from: Square, to: Square, color: AnnotationColor) => void
  /** Marks a square for the user, or removes the same mark if it exists. */
  toggleUserSquare: (square: Square, color: AnnotationColor) => void
  /** Replaces one owner's annotations; other owners are untouched. */
  setAnnotations: (owner: AnnotationOwner, annotations: readonly Annotation[]) => void
  /** Clears one owner's annotations, or all of them when no owner is given. */
  clearAnnotations: (owner?: AnnotationOwner) => void

  clearError: () => void
  /**
   * Re-reads the service snapshot after an owner changed the game directly (for example a
   * training session committing an opponent move). No-op when the position is unchanged.
   */
  sync: () => void
}

export type ChessStore = ChessStoreState & ChessStoreActions

export interface ChessStoreOptions {
  /**
   * Optional owner of move commits (training sessions). When set, a legal move request from the
   * board is passed here INSTEAD of being played: the handler validates it, commits it to the
   * same ChessService itself when accepted, and returns true; false snaps the piece back.
   * Legality and promotion detection still come from ChessService.
   */
  readonly moveHandler?: (move: MoveInput) => boolean
}

const NO_MOVES: readonly LegalMove[] = Object.freeze([])
const NO_ANNOTATIONS: readonly Annotation[] = Object.freeze([])

function checkSquareOf(snapshot: GameSnapshot): Square | null {
  return snapshot.status.isCheck ? findKingSquare(snapshot.fen, snapshot.turn) : null
}

function commitOf(snapshot: GameSnapshot, previous: ChessStoreState['lastCommit']): { nodeId: string; seq: number } {
  return { nodeId: snapshot.nodeId, seq: (previous?.seq ?? 0) + 1 }
}

function withoutOwner(annotations: readonly Annotation[], owner: AnnotationOwner): readonly Annotation[] {
  const kept = annotations.filter((annotation) => annotation.owner !== owner)
  return kept.length === annotations.length ? annotations : Object.freeze(kept)
}

/** A service for analysis workspaces: playing a move on a historical position makes a variation. */
export function createBranchingService(): ChessService {
  const service = new ChessService()
  service.setAllowBranching(true)
  return service
}

export function createChessStore(
  service: ChessService = createBranchingService(),
  options: ChessStoreOptions = {},
): StoreApi<ChessStore> {
  const { moveHandler } = options
  return createStore<ChessStore>()((set, get) => {
    /** State after the displayed position changed: drop transient interaction state. */
    const positionState = (
      snapshot: GameSnapshot,
      options: { clearAllAnnotations?: boolean } = {},
    ): Partial<ChessStoreState> => ({
      snapshot,
      checkSquare: checkSquareOf(snapshot),
      selectedSquare: null,
      legalTargets: NO_MOVES,
      pendingPromotion: null,
      lastError: null,
      // User drawings belong to a position; hint/engine layers are managed by their owners.
      annotations: options.clearAllAnnotations
        ? NO_ANNOTATIONS
        : withoutOwner(get().annotations, 'user'),
    })

    const applyResult = (
      result: ChessResult<GameSnapshot>,
      options?: { clearAllAnnotations?: boolean },
    ): boolean => {
      if (result.ok) {
        set(positionState(result.value, options))
        return true
      }
      set({ lastError: result.error })
      return false
    }

    const applySnapshot = (snapshot: GameSnapshot): void => {
      // Navigation that does not change the displayed position (e.g. End while already live)
      // must not wipe the selection or the user's arrows. ChessService may still return a
      // fresh snapshot object here, so compare the position, not the reference.
      const current = get().snapshot
      if (
        snapshot.cursor === current.cursor &&
        snapshot.moves.length === current.moves.length &&
        snapshot.fen === current.fen &&
        snapshot.nodeId === current.nodeId &&
        snapshot.treeVersion === current.treeVersion
      ) {
        return
      }
      set(positionState(snapshot))
    }

    const toggleUser = (annotation: Annotation, matches: (existing: Annotation) => boolean): void => {
      const current = get().annotations
      const existing = current.find((item) => item.owner === 'user' && matches(item))
      const next = existing
        ? current.filter((item) => item !== existing)
        : [...current.filter((item) => !(item.owner === 'user' && sameTarget(item, annotation))), annotation]
      set({ annotations: Object.freeze(next) })
    }

    const initial = service.getSnapshot()

    return {
      snapshot: initial,
      selectedSquare: null,
      legalTargets: NO_MOVES,
      pendingPromotion: null,
      orientation: 'w',
      annotations: NO_ANNOTATIONS,
      checkSquare: checkSquareOf(initial),
      lastError: null,
      lastCommit: null,

      selectSquare: (square) => {
        const { selectedSquare, legalTargets, pendingPromotion, snapshot } = get()
        if (pendingPromotion !== null) return

        if (selectedSquare !== null && legalTargets.some((move) => move.to === square)) {
          get().tryMove(selectedSquare, square)
          return
        }
        if (square === selectedSquare || !(snapshot.isLive || service.branchingAllowed)) {
          get().clearSelection()
          return
        }
        const moves = service.getLegalMoves(square)
        if (moves.length === 0) {
          get().clearSelection()
          return
        }
        set({ selectedSquare: square, legalTargets: moves })
      },

      clearSelection: () => {
        if (get().selectedSquare === null && get().legalTargets.length === 0) return
        set({ selectedSquare: null, legalTargets: NO_MOVES })
      },

      tryMove: (from, to) => {
        if (get().pendingPromotion !== null) return 'rejected'
        if (moveHandler !== undefined) {
          const candidates = get().snapshot.isLive || service.branchingAllowed ? service.getLegalMoves(from).filter((move) => move.to === to) : []
          if (candidates.length === 0) {
            set({
              lastError: { code: 'ILLEGAL_MOVE', message: `Illegal move: ${from}${to}` },
              selectedSquare: null,
              legalTargets: NO_MOVES,
            })
            return 'rejected'
          }
          if (candidates.some((move) => move.promotion !== undefined)) {
            set({
              pendingPromotion: { from, to, color: get().snapshot.turn },
              selectedSquare: null,
              legalTargets: NO_MOVES,
              lastError: null,
            })
            return 'promotion-pending'
          }
          const accepted = moveHandler({ from, to })
          get().sync()
          if (get().selectedSquare !== null) set({ selectedSquare: null, legalTargets: NO_MOVES })
          return accepted ? 'moved' : 'rejected'
        }
        const result = service.move({ from, to })
        if (result.ok) {
          set({ ...positionState(result.value), lastCommit: commitOf(result.value, get().lastCommit) })
          return 'moved'
        }
        if (result.error.code === 'PROMOTION_REQUIRED') {
          set({
            pendingPromotion: { from, to, color: get().snapshot.turn },
            selectedSquare: null,
            legalTargets: NO_MOVES,
            lastError: null,
          })
          return 'promotion-pending'
        }
        set({ lastError: result.error, selectedSquare: null, legalTargets: NO_MOVES })
        return 'rejected'
      },

      confirmPromotion: (piece) => {
        const pending = get().pendingPromotion
        if (pending === null) return false
        if (moveHandler !== undefined) {
          set({ pendingPromotion: null })
          const accepted = moveHandler({ from: pending.from, to: pending.to, promotion: piece })
          get().sync()
          return accepted
        }
        const result = service.move({ from: pending.from, to: pending.to, promotion: piece })
        if (!result.ok) {
          set({ pendingPromotion: null, lastError: result.error })
          return false
        }
        set({ ...positionState(result.value), lastCommit: commitOf(result.value, get().lastCommit) })
        return true
      },

      cancelPromotion: () => {
        if (get().pendingPromotion === null) return
        set({ pendingPromotion: null })
      },

      undo: () => {
        applyResult(service.undo())
      },
      redo: () => {
        applyResult(service.redo())
      },
      restart: () => {
        set(positionState(service.restart(), { clearAllAnnotations: true }))
      },
      newGame: () => {
        set(positionState(service.newGame(), { clearAllAnnotations: true }))
      },
      loadFen: (fen) => applyResult(service.loadFen(fen), { clearAllAnnotations: true }),
      loadPgn: (pgn) => applyResult(service.loadPgn(pgn), { clearAllAnnotations: true }),
      exportPgn: (mode) => service.exportPgn(mode),
      getTree: () => service.getTree(),
      goToNode: (id) => {
        const result = service.goToNode(id)
        if (!result.ok) {
          set({ lastError: result.error })
          return
        }
        applySnapshot(result.value)
      },
      deleteBranch: (id) => {
        const result = service.deleteBranch(id)
        if (!result.ok) {
          set({ lastError: result.error })
          return false
        }
        applySnapshot(result.value)
        return true
      },

      goTo: (index) => {
        const result = service.goTo(index)
        if (!result.ok) {
          set({ lastError: result.error })
          return
        }
        applySnapshot(result.value)
      },
      goToStart: () => {
        applySnapshot(service.goToStart())
      },
      goToPrevious: () => {
        applySnapshot(service.goToPrevious())
      },
      goToNext: () => {
        applySnapshot(service.goToNext())
      },
      goToLive: () => {
        applySnapshot(service.goToLive())
      },

      flipBoard: () => {
        set((state) => ({ orientation: state.orientation === 'w' ? 'b' : 'w' }))
      },
      setOrientation: (orientation) => {
        set({ orientation })
      },

      toggleUserArrow: (from, to, color) => {
        if (from === to) return
        toggleUser(
          { kind: 'arrow', owner: 'user', from, to, color },
          (item) => item.kind === 'arrow' && item.from === from && item.to === to && item.color === color,
        )
      },
      toggleUserSquare: (square, color) => {
        toggleUser(
          { kind: 'square', owner: 'user', square, color },
          (item) => item.kind === 'square' && item.square === square && item.color === color,
        )
      },
      setAnnotations: (owner, annotations) => {
        const own = annotations.map((annotation) => ({ ...annotation, owner }))
        set((state) => ({
          annotations: Object.freeze([...withoutOwner(state.annotations, owner), ...own]),
        }))
      },
      clearAnnotations: (owner) => {
        set((state) => ({
          annotations: owner === undefined ? NO_ANNOTATIONS : withoutOwner(state.annotations, owner),
        }))
      },

      clearError: () => {
        if (get().lastError !== null) set({ lastError: null })
      },

      sync: () => {
        const next = service.getSnapshot()
        const current = get().snapshot
        if (next === current) return
        const samePosition =
          next.nodeId === current.nodeId &&
          next.cursor === current.cursor &&
          next.moves.length === current.moves.length &&
          next.fen === current.fen &&
          next.startFen === current.startFen
        // Same displayed position: refresh the snapshot but keep selection and drawings.
        if (samePosition) set({ snapshot: next })
        else set(positionState(next))
      },
    }
  })
}

/** Same arrow path or same square, regardless of color (a new color replaces the old one). */
function sameTarget(a: Annotation, b: Annotation): boolean {
  if (a.kind === 'arrow' && b.kind === 'arrow') return a.from === b.from && a.to === b.to
  if (a.kind === 'square' && b.kind === 'square') return a.square === b.square
  return false
}

/** App-wide store instance used by the workspace. Tests create their own via createChessStore(). */
export const chessStore = createChessStore()

// The free board is open to visitors: leaving an account clears the game it had there.
let lastScope = storageScope()
onStorageScopeChange(() => {
  if (lastScope !== null) chessStore.getState().newGame()
  lastScope = storageScope()
})

export function useChessStore<T>(selector: (state: ChessStore) => T): T {
  return useStore(chessStore, selector)
}
