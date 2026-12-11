/**
 * DataPort over a PGlite test database: the same rows (cloud.rows.ts) and database functions as
 * the Supabase adapter, executed as the signed-in user with RLS.
 */
import type { DataPort } from '@/cloud/auth.port'
import { authFail, authOk } from '@/cloud/auth.port'
import { cardFromRow, cardRow, chessFromRows, lineFromRow, lineRow, sessionRow, settingsFromRow, settingsStampsFromRow, summaryFromRow } from '@/cloud/cloud.rows'
import type { RemoteLine } from '@/cloud/migration'
import type { PositionCard, SessionSummary } from '@/progress/progress.types'
import type { TestDatabase } from './database'

export const SETTINGS_STAMP = 1_700_000_000_000

export function pgliteData(t: TestDatabase): DataPort {
  return {
    fetchRemote: async (userId) => {
      try {
        const sessions = await t.asUser<{ id: string; payload_version: number; payload: unknown }>(userId, 'select id, payload_version, payload from public.training_sessions')
        const cards: Record<string, PositionCard> = {}
        for (const row of await t.asUser<{ card_id: string; card_version: number; card: unknown }>(userId, 'select card_id, card_version, card from public.position_cards')) {
          const card = cardFromRow(row)
          if (card !== null) cards[card.id] = card
        }
        const lines: Record<string, RemoteLine> = {}
        for (const row of await t.asUser<{ line_key: string; completions: number; last_completed_at: Date | null; learned_at: Date | null }>(
          userId,
          `select line_key, completions, to_char(last_completed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as last_completed_at,
             to_char(learned_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as learned_at from public.line_progress`,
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
