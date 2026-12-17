/**
 * DataPort over a PGlite test database: the same rows (cloud.rows.ts) and database functions as
 * the Supabase adapter, executed as the signed-in user with RLS.
 */
import type { DataPort } from '@/cloud/auth.port'
import { authFail, authOk } from '@/cloud/auth.port'
import { PROGRESS_RESET_FIELD, cardFromRow, cardRow, chessFromRows, lineFromRow, lineRow, progressResetFromRow, sessionRow, settingsFromRow, settingsStampsFromRow, summaryFromRow } from '@/cloud/cloud.rows'
import type { RemoteLine } from '@/cloud/migration'
import { reviewFromRow, reviewRow, savedGameFromRow, savedGameRow, timeOf, variationFromRow, variationRow } from '@/cloud/games-sync'
import type { SavedGame, StoredReview, StoredVariations } from '@/review/review.storage'
import type { PositionCard, SessionSummary } from '@/progress/progress.types'
import type { TestDatabase } from './database'
import { puzzleFromRow, puzzleRow } from '@/cloud/puzzles-sync'
import type { PuzzleRecord } from '@/puzzles/puzzle.progress'

export const SETTINGS_STAMP = 1_700_000_000_000

export function pgliteData(t: TestDatabase): DataPort {
  return {
    pushUsage: async (userId, rows) => {
      try {
        await t.asUser(userId, 'select public.merge_daily_activity($1)', [JSON.stringify(rows)])
        return authOk(null)
      } catch {
        return authFail('unknown')
      }
    },
    fetchRemote: async (userId) => {
      try {
        const sessions = await t.asUser<{ id: string; payload_version: number; payload: unknown }>(userId, 'select id, payload_version, payload from public.training_sessions')
        const cards: Record<string, PositionCard> = {}
        for (const row of await t.asUser<{ card_id: string; card_version: number; card: unknown }>(userId, 'select card_id, card_version, card from public.position_cards')) {
          const card = cardFromRow(row)
          if (card !== null) cards[card.id] = card
        }
        const lines: Record<string, RemoteLine> = {}
        for (const row of await t.asUser<{ line_key: string; completions: number; last_completed_at: Date | null; learned_at: Date | null; explored_at: Date | null }>(
          userId,
          `select line_key, completions, to_char(last_completed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as last_completed_at,
             to_char(learned_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as learned_at,
             to_char(explored_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as explored_at from public.line_progress`,
        )) {
          const parsed = lineFromRow(row)
          if (parsed !== null) lines[row.line_key] = parsed
        }
        const settings = await t.asUser<{ settings: unknown; field_updated_at: unknown }>(userId, 'select settings, field_updated_at from public.user_settings')
        const chess = await t.asUser<{ provider: string; username: string }>(userId, 'select provider, username from public.chess_accounts')
        return authOk({
          sessionIds: new Set(sessions.map((row) => row.id)),
          sessions: sessions.map(summaryFromRow).filter((summary): summary is SessionSummary => summary !== null),
          settingsStamps: settingsStampsFromRow(settings[0] ?? null),
          progressResetAt: progressResetFromRow(settings[0] ?? null),
          cards, lines, settings: settingsFromRow(settings[0] ?? null), chess: chessFromRows(chess) })
      } catch {
        return authFail('unknown')
      }
    },
    upload: async (userId, plan) => {
      try {
        for (const summary of plan.sessions) {
          const row = sessionRow(summary)
          await t.asUser(
            userId,
            `insert into public.training_sessions (user_id, id, opening_id, mode, ended_at, payload_version, payload) values ($1, $2, $3, $4, $5, $6, $7) on conflict do nothing`,
            [userId, row.id, row.opening_id, row.mode, row.ended_at, row.payload_version, JSON.stringify(row.payload)],
          )
        }
        if (plan.cards.length > 0) await t.asUser(userId, 'select public.merge_position_cards($1)', [JSON.stringify(plan.cards.map(cardRow))])
        if (plan.lines.length > 0) await t.asUser(userId, 'select public.merge_line_progress($1)', [JSON.stringify(plan.lines.map(({ key, line: value }) => lineRow(key, value)))])
        if (plan.settings !== null) await t.asUser(userId, 'select public.fill_user_settings($1, $2)', [JSON.stringify(plan.settings), SETTINGS_STAMP])
        for (const entry of plan.chess) {
          await t.asUser(userId, 'insert into public.chess_accounts (user_id, provider, username) values ($1, $2, $3) on conflict do nothing', [userId, entry.provider, entry.username])
        }
        return authOk(null)
      } catch {
        return authFail('unknown')
      }
    },
    fetchGameIndex: async (userId) => {
      try {
        const index = (rows: Array<{ key: string; at: unknown }>): Record<string, number> => Object.fromEntries(rows.map((row) => [row.key, timeOf(row.at) ?? 0]))
        const iso = `to_char(%s at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`
        return authOk({
          games: index(await t.asUser(userId, `select game_key as key, (metadata->>'savedAt')::float8 as at from public.saved_games`)),
          reviews: index(await t.asUser(userId, `select cache_key as key, ${iso.replace('%s', 'saved_at')} as at from public.game_reviews`)),
          variations: index(await t.asUser(userId, `select game_key as key, ${iso.replace('%s', 'client_updated_at')} as at from public.game_variations`)),
        })
      } catch {
        return authFail('unknown')
      }
    },
    fetchGameRecords: async (userId, keys) => {
      try {
        const iso = (column: string): string => `to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as ${column}`
        const games = (await t.asUser(userId, 'select game_key, pgn, metadata from public.saved_games where game_key = any($1)', [keys.games])).map((row) => savedGameFromRow(row as never)).filter((value): value is SavedGame => value !== null)
        const reviews = (await t.asUser(userId, `select cache_key, game_key, result, ${iso('saved_at')} from public.game_reviews where cache_key = any($1)`, [keys.reviews])).map((row) => reviewFromRow(row as never)).filter((value): value is StoredReview => value !== null)
        const variations = (await t.asUser(userId, `select game_key, content_hash, pgn, ${iso('client_updated_at')} from public.game_variations where game_key = any($1)`, [keys.variations])).map((row) => variationFromRow(row as never)).filter((value): value is StoredVariations => value !== null)
        return authOk({ games, reviews, variations })
      } catch {
        return authFail('unknown')
      }
    },
    pushGameRecords: async (userId, records) => {
      try {
        for (const saved of records.games) {
          const row = savedGameRow(saved)
          await t.asUser(
            userId,
            'insert into public.saved_games (user_id, game_key, provider, content_hash, pgn, metadata, played_at) values ($1, $2, $3, $4, $5, $6, $7) on conflict do nothing',
            [userId, row.game_key, row.provider, row.content_hash, row.pgn, JSON.stringify(row.metadata), row.played_at],
          )
        }
        if (records.reviews.length > 0) await t.asUser(userId, 'select public.put_game_reviews($1)', [JSON.stringify(records.reviews.map(reviewRow))])
        if (records.variations.length > 0) await t.asUser(userId, 'select public.merge_game_variations($1)', [JSON.stringify(records.variations.map(variationRow))])
        return authOk(null)
      } catch (error) {
        console.error(error)
        return authFail('unknown')
      }
    },
    resetProgress: async (userId, at) => {
      try {
        for (const table of ['training_sessions', 'position_cards', 'line_progress']) await t.asUser(userId, `delete from public.${table} where user_id = $1`, [userId])
        const field = JSON.stringify({ [PROGRESS_RESET_FIELD]: at })
        await t.asUser(userId, 'select public.merge_user_settings($1, $2)', [field, field])
        return authOk(null)
      } catch {
        return authFail('unknown')
      }
    },
    fetchPuzzleResults: async (userId) => {
      try {
        const records: Record<string, PuzzleRecord> = {}
        for (const row of await t.asUser<{ puzzle_id: string; first_result: string; first_at: string; solved_at: string | null }>(
          userId,
          `select puzzle_id, first_result, to_char(first_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as first_at,
             to_char(solved_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as solved_at from public.puzzle_results`,
        )) {
          const record = puzzleFromRow(row)
          if (record !== null) records[row.puzzle_id] = record
        }
        return authOk(records)
      } catch {
        return authFail('unknown')
      }
    },
    pushPuzzleResults: async (userId, rows) => {
      try {
        if (rows.length > 0) await t.asUser(userId, 'select public.merge_puzzle_results($1)', [JSON.stringify(rows.map(([id, record]) => puzzleRow(id, record)))])
        return authOk(null)
      } catch {
        return authFail('unknown')
      }
    },
    pushSettings: async (userId, values, stamps) => {
      try {
        await t.asUser(userId, 'select public.merge_user_settings($1, $2)', [JSON.stringify(values), JSON.stringify(stamps)])
        return authOk(null)
      } catch {
        return authFail('unknown')
      }
    },
  }
}
