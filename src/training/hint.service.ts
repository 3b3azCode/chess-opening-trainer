/**
 * Progressive hints. Every level is built from verified data only:
 *   1. strategic clue: authored notes around the position (the opponent's threat, the plan of
 *      the trainee's previous move, the opponent move's idea) or, when the repertoire has no
 *      such note, the variation's authored strategic themes. Never names the move.
 *   2. piece / motif: the moving piece type, castling / capture / check facts derived from the
 *      verified recommended move, plus the motifs authored for it.
 *   3. visual: the piece's square and the destination square (board marks, owner "hint").
 *   4. reveal: the move itself (arrow) and its explanation.
 * A position answered after any hint is never counted as an independent first-attempt success.
 */
import { previewMove } from '@/chess'
import type { MoveEdge, MoveNote } from '@/openings/opening.types'
import type { Annotation } from '@/types/annotation.types'
import type { TrainingGraph } from './repertoire.validator'
import type { HintContent, TeachingMove } from './training.types'

export const MAX_HINT_LEVEL = 4

export interface HintContext {
  readonly graph: TrainingGraph
  readonly fen: string
  readonly recommended: TeachingMove
  /** The opponent move that led to this position (null at the start). */
  readonly lastOpponentEdge: MoveEdge | null
  /** The trainee's previous move (null at the start). */
  readonly lastTraineeEdge: MoveEdge | null
  /** Variations whose notes are preferred (teaching line first). */
  readonly variationIds: readonly string[]
}

export function buildHint(level: number, context: HintContext): HintContent {
  const { graph, recommended } = context
  switch (level) {
    case 1: {
      const opponentNote = context.lastOpponentEdge === null ? null : graph.note(context.lastOpponentEdge, context.variationIds)
      if (opponentNote?.threat !== undefined) return clue('opponent-threat', opponentNote)
      const traineeNote = context.lastTraineeEdge === null ? null : graph.note(context.lastTraineeEdge, context.variationIds)
      if (traineeNote?.plan !== undefined) return clue('plan', traineeNote)
      if (opponentNote !== null) return clue('opponent-note', opponentNote)
      const variationId = context.variationIds.find((id) => graph.repertoire.getVariation(id) !== null) ?? null
      const themes = variationId === null ? [] : (graph.repertoire.getVariation(variationId)?.strategicThemes ?? [])
      return { level: 1, source: 'themes', note: null, variationId, themes }
    }
    case 2: {
      const preview = previewMove(context.fen, { from: recommended.from, to: recommended.to, promotion: promotionOf(recommended.uci) })
      const facts = preview.ok
        ? preview.value
        : { piece: 'p' as const, isCastle: false, isCapture: false, givesCheck: false }
      return {
        level: 2,
        piece: facts.piece,
        isCastle: facts.isCastle,
        isCapture: facts.isCapture,
        givesCheck: facts.givesCheck,
        motifs: recommended.note?.motifs ?? [],
        note: recommended.note,
      }
    }
    case 3:
      return { level: 3, from: recommended.from, to: recommended.to }
    default:
      return { level: 4, san: recommended.san, uci: recommended.uci, from: recommended.from, to: recommended.to, note: recommended.note }
  }
}

/** Board marks for the deepest hint shown (owner "hint": user drawings are never touched). */
export function hintAnnotations(content: readonly HintContent[]): Annotation[] {
  const deepest = content[content.length - 1]
  if (deepest === undefined) return []
  if (deepest.level === 3) {
    return [
      { kind: 'square', owner: 'hint', square: deepest.from, color: 'blue' },
      { kind: 'square', owner: 'hint', square: deepest.to, color: 'blue' },
    ]
  }
  if (deepest.level === 4) return [{ kind: 'arrow', owner: 'hint', from: deepest.from, to: deepest.to, color: 'green' }]
  return []
}

function clue(source: 'opponent-threat' | 'plan' | 'opponent-note', note: MoveNote | null): HintContent {
  return { level: 1, source, note, variationId: null, themes: [] }
}

function promotionOf(uci: string): 'q' | 'r' | 'b' | 'n' | undefined {
  const piece = uci.charAt(4)
  return piece === 'q' || piece === 'r' || piece === 'b' || piece === 'n' ? piece : undefined
}
