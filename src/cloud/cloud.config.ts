/**
 * Cloud (Supabase) configuration, read from Vite env variables at build time.
 *
 * Only the project URL and the PUBLIC client key (the "publishable" key, formerly "anon") may ever
 * reach the browser. Row Level Security is what protects the data; the public key grants nothing
 * by itself. A secret / service_role key is refused here so a misconfigured .env can never ship it.
 *
 * Missing or invalid configuration is not an error: the app runs in guest mode (local only).
 */
export interface CloudConfig {
  readonly url: string
  readonly publicKey: string
}

/** localStorage key of the Supabase session (owned by its client). */
export const AUTH_STORAGE_KEY = 'cot.auth'

export type CloudConfigProblem = 'missing' | 'invalid-url' | 'secret-key'

export type CloudConfigResult = { readonly ok: true; readonly config: CloudConfig } | { readonly ok: false; readonly problem: CloudConfigProblem }

/** Decodes the payload of a legacy JWT-style key, or null. */
function jwtRole(key: string): string | null {
  const parts = key.split('.')
  if (parts.length !== 3) return null
  try {
    const json = atob(parts[1]!.replace(/-/g, '+').replace(/_/g, '/'))
    const payload = JSON.parse(json) as { role?: unknown }
    return typeof payload.role === 'string' ? payload.role : null
  } catch {
    return null
  }
}

export function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  const role = jwtRole(key)
  return role !== null && role !== 'anon'
}

export function parseCloudConfig(env: { readonly [key: string]: unknown }): CloudConfigResult {
  const url = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : ''
  const publicKey = typeof env.VITE_SUPABASE_PUBLISHABLE_KEY === 'string' ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim() : ''
  if (url === '' || publicKey === '') return { ok: false, problem: 'missing' }
  if (isSecretKey(publicKey)) return { ok: false, problem: 'secret-key' }
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return { ok: false, problem: 'invalid-url' }
  }
  const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return { ok: false, problem: 'invalid-url' }
  return { ok: true, config: { url: parsed.origin, publicKey } }
}

export const cloudConfig: CloudConfigResult = parseCloudConfig(import.meta.env)
