/**
 * The one Supabase client of the app, or null in guest mode (no or invalid configuration).
 * Created lazily so guest sessions and tests never load or open anything remote.
 *
 * Auth: PKCE flow (email links carry a one-time code, not tokens in the URL), the session is kept
 * in localStorage under its own key and refreshed automatically.
 */
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cloudConfig } from './cloud.config'

export const AUTH_STORAGE_KEY = 'cot.auth'

let client: SupabaseClient | null | undefined

export function isCloudEnabled(): boolean {
  return cloudConfig.ok
}

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client
  if (!cloudConfig.ok) {
    client = null
    return client
  }
  client = createClient(cloudConfig.config.url, cloudConfig.config.publicKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: AUTH_STORAGE_KEY,
    },
  })
  return client
}
