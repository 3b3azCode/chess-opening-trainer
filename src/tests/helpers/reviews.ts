/** Fixtures for reviewed games, stored reviews and variations (games sync tests). */
import type { ImportedGame } from '@/games/game.types'
import type { SavedGame, StoredReview, StoredVariations } from '@/review/review.storage'
import { CLASSIFICATION_ALGORITHM_VERSION } from '@/review/review.types'
import type { ReviewResult } from '@/review/review.types'

export const GAME_PGN = '[White "ana_w"]\n[Black "rival"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 1-0'

export function importedGame(id: string, playedAt: number | null = 1_765_000_000_000): ImportedGame {
  return {
    provider: 'lichess',
    id,
    url: null,
    white: { username: 'ana_w', rating: 1500 },
    black: { username: 'rival', rating: 1480 },
    result: '1-0',
    termination: 'Resignation',
    timeControl: '5+0',
    category: 'blitz',
    playedAt,
    rated: true,
    variant: 'standard',
    pgn: GAME_PGN,
  }
}

export function savedGame(id: string, savedAt: number): SavedGame {
  return { gameKey: `lichess:${id}`, game: importedGame(id), username: 'ana_w', savedAt }
}

export function reviewResult(gameKey: string, accuracy: number, algorithmVersion: number = CLASSIFICATION_ALGORITHM_VERSION): ReviewResult {
  const player = (value: number) => ({ counts: {}, unclassified: 0, accuracy: value, accuracyMoves: 0 })
  return {
    gameKey,
    contentHash: 'h1',
    engine: { name: 'Stockfish 19', buildLabel: 'test', buildId: 'build-1', threads: 1, hashMb: 16 },
    settings: { depth: 16, verifyDepth: 20, verifyMs: 1000, multiPv: 1 },
    algorithmVersion,
    createdAt: 0,
    moves: [],
    evals: [null],
    summary: { w: player(accuracy), b: player(accuracy - 10), supported: {} },
  } as unknown as ReviewResult
}

export function storedReview(id: string, savedAt: number, accuracy = 80): StoredReview {
  const gameKey = `lichess:${id}`
  return { cacheKey: `${gameKey}|h1|Stockfish 19|build-1|d16|vd20|vt1000|pv1|v${CLASSIFICATION_ALGORITHM_VERSION}`, gameKey, savedAt, result: reviewResult(gameKey, accuracy) }
}

export function variationsOf(id: string, updatedAt: number, pgn = `${GAME_PGN.replace(' 1-0', '')} (3... Nf6) 1-0`): StoredVariations {
  return { gameKey: `lichess:${id}`, contentHash: 'h1', pgn, updatedAt }
}
