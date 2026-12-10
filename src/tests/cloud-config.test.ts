/** Cloud configuration (Phase 7.5.1): guest mode without config, public keys only, safe env files. */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { isSecretKey, parseCloudConfig } from '@/cloud/cloud.config'
import { getSupabase, isCloudEnabled } from '@/cloud/supabase.client'

const jwt = (payload: object) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify(payload)).replace(/=+$/, '')}.signature`
const URL_OK = 'https://abcdefghijkl.supabase.co'

describe('cloud config', () => {
  it('falls back to guest mode when nothing is configured', () => {
    expect(parseCloudConfig({})).toEqual({ ok: false, problem: 'missing' })
    expect(parseCloudConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_PUBLISHABLE_KEY: '  ' })).toEqual({ ok: false, problem: 'missing' })
  })

  it('accepts a project URL with a publishable or legacy anon key', () => {
    expect(parseCloudConfig({ VITE_SUPABASE_URL: `${URL_OK}/`, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc' })).toEqual({
      ok: true,
      config: { url: URL_OK, publicKey: 'sb_publishable_abc' },
    })
    expect(parseCloudConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_PUBLISHABLE_KEY: jwt({ role: 'anon' }) }).ok).toBe(true)
  })

  it('refuses secret and service_role keys, so they can never run in the browser', () => {
    expect(isSecretKey('sb_secret_abc')).toBe(true)
    expect(isSecretKey(jwt({ role: 'service_role' }))).toBe(true)
    expect(isSecretKey(jwt({ role: 'anon' }))).toBe(false)
    expect(isSecretKey('sb_publishable_abc')).toBe(false)
    expect(parseCloudConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' })).toEqual({ ok: false, problem: 'secret-key' })
    expect(parseCloudConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_PUBLISHABLE_KEY: jwt({ role: 'service_role' }) })).toEqual({ ok: false, problem: 'secret-key' })
  })

  it('requires https, except for a local Supabase', () => {
    expect(parseCloudConfig({ VITE_SUPABASE_URL: 'http://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' })).toEqual({ ok: false, problem: 'invalid-url' })
    expect(parseCloudConfig({ VITE_SUPABASE_URL: 'not a url', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' })).toEqual({ ok: false, problem: 'invalid-url' })
    expect(parseCloudConfig({ VITE_SUPABASE_URL: 'http://127.0.0.1:54321', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }).ok).toBe(true)
  })

  it('creates no client in the test build (guest mode)', () => {
    expect(isCloudEnabled()).toBe(false)
    expect(getSupabase()).toBeNull()
  })

  it('keeps real env files out of git and the example free of values', () => {
    const root = path.resolve(import.meta.dirname, '..', '..')
    const ignore = readFileSync(path.join(root, '.gitignore'), 'utf8')
    expect(ignore).toMatch(/^\.env$/m)
    expect(ignore).toMatch(/^\.env\.\*$/m)
    expect(ignore).toMatch(/^!\.env\.example$/m)
    const example = readFileSync(path.join(root, '.env.example'), 'utf8')
    for (const line of example.split(/\r?\n/).filter((item) => /^VITE_/.test(item))) expect(line).toMatch(/=$/)
    expect(example).not.toMatch(/sb_secret_[A-Za-z0-9]/)
  })
})
