/**
 * Position-aware opening recognition for a game history.
 *
 * Two independent answers:
 * - classification: the deepest position of the history that has a name in the lichess
 *   dataset (names any opening, supported or not; matched by position, so transpositions
 *   are handled);
 * - repertoire: whether the CURRENT position is in a curated repertoire, which variation
 *   it belongs to (most specific, or ambiguous), whether it was reached by a transposition,
 *   and, when the game has left the repertoire, where that happened.
 *
 * Pure and synchronous; no engine involvement.
 */
import type { Classifier, HistoryClassification } from './classification/classifier.ts'
import { classifyHistory } from './classification/classifier.ts'
import type { LineRecord } from './opening.types.ts'
import { openingPositionKey } from './position-key.ts'
import type { OpeningPositionKey } from './position-key.ts'
import type { RepertoireService, VariationMatch } from './repertoire.service.ts'

export interface RecognitionInput {
  /** FEN of every position of the displayed history: start position first, current last. */
  readonly fens: readonly string[]
  /** UCI moves between those positions (fens.length - 1 entries). */
  readonly moves: readonly string[]
}

export type RepertoireRecognition =
  | {
      readonly status: 'in-repertoire'
      readonly openingId: string
      readonly openingName: string
      /** Before the opening's root position (e.g. before 3.Bc4). */
      readonly isApproach: boolean
      readonly match: VariationMatch
      /** Reached by a move order that is not itself in the repertoire. */
      readonly transposed: boolean
      readonly endpointLines: readonly LineRecord[]
      readonly key: OpeningPositionKey
      /** Covered continuations from here. */
      readonly continuationCount: number
    }
  | {
      readonly status: 'left-repertoire'
      readonly openingId: string
      readonly openingName: string
      readonly lastMatch: VariationMatch
      /** History index of the last repertoire position. */
      readonly lastIndex: number
      /** The move (SAN unknown here: UCI) that left the repertoire. */
      readonly leavingMove: string | null
    }
  | { readonly status: 'not-in-repertoire' }

export interface OpeningRecognition {
  readonly classification: HistoryClassification | null
  readonly repertoire: RepertoireRecognition
}

export function historyKeys(fens: readonly string[]): (OpeningPositionKey | null)[] {
  return fens.map((fen) => openingPositionKey(fen))
}

export function recognizeOpening(
  input: RecognitionInput,
  repertoires: readonly RepertoireService[],
  classifier: Classifier | null,
): OpeningRecognition {
  const keys = historyKeys(input.fens)
  const validKeys = keys.filter((key): key is OpeningPositionKey => key !== null)
  const classification = classifier === null ? null : classifyHistory(classifier, validKeys)
  return { classification, repertoire: recognizeRepertoire(keys, input.moves, repertoires) }
}

function recognizeRepertoire(
  keys: readonly (OpeningPositionKey | null)[],
  moves: readonly string[],
  repertoires: readonly RepertoireService[],
): RepertoireRecognition {
  const current = keys[keys.length - 1] ?? null
  if (current !== null) {
    // Prefer a repertoire where the position is past the approach.
    const holders = repertoires.filter((repertoire) => repertoire.getNode(current) !== null)
    const holder = holders.find((repertoire) => !repertoire.getNode(current)!.isApproach) ?? holders[0]
    if (holder !== undefined) {
      const node = holder.getNode(current)!
      return {
        status: 'in-repertoire',
        openingId: holder.opening.id,
        openingName: holder.opening.name,
        isApproach: node.isApproach,
        match: holder.matchVariations(current),
        transposed: !followsRepertoire(holder, keys, moves),
        endpointLines: holder.getEndpointLines(current),
        key: current,
        continuationCount: node.outgoing.length,
      }
    }
  }
  // Left the repertoire: find the latest earlier position that was in one (past the approach).
  for (let index = keys.length - 2; index >= 0; index -= 1) {
    const key = keys[index]
    if (key === null || key === undefined) continue
    for (const repertoire of repertoires) {
      const node = repertoire.getNode(key)
      if (node === null || node.isApproach) continue
      return {
        status: 'left-repertoire',
        openingId: repertoire.opening.id,
        openingName: repertoire.opening.name,
        lastMatch: repertoire.matchVariations(key),
        lastIndex: index,
        leavingMove: moves[index] ?? null,
      }
    }
  }
  return { status: 'not-in-repertoire' }
}

/** True when every move of the history is a repertoire edge (no transposition involved). */
function followsRepertoire(
  repertoire: RepertoireService,
  keys: readonly (OpeningPositionKey | null)[],
  moves: readonly string[],
): boolean {
  for (let index = 0; index < moves.length; index += 1) {
    const from = keys[index]
    if (from === null || from === undefined) return false
    if (repertoire.getEdge(`${from}|${moves[index]}`) === null) return false
  }
  return true
}
