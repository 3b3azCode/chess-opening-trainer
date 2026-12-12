import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests run against two production builds of their own, never the dev server: a
 * developer's .env.local points at a real Supabase project, and tests must not reach it.
 * - guest:   no cloud configuration, the app opens directly.
 * - members: an invented Supabase address (answers are mocked), so the landing page and the gate show.
 */
const GUEST_PORT = 4174
const MEMBERS_PORT = 4175

const serve = (name: string, port: number, env: Record<string, string>) => {
  const outDir = `node_modules/.cache/e2e/${name}`
  return {
    // --bypass-lock: Vite expects one preview per project; these two use their own folder and port.
    command: `node scripts/prepare-engine.mjs && npx vite build --outDir ${outDir} --emptyOutDir && npx vite preview --outDir ${outDir} --port ${port} --strictPort --bypass-lock`,
    url: `http://localhost:${port}`,
    env,
    // A server left on this port could be an old build.
    reuseExistingServer: false,
    timeout: 180_000,
  }
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // Two of the tests run Stockfish: more workers would only starve it.
  workers: 3,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, locale: 'en-US', trace: 'retain-on-failure' },
  projects: [
    { name: 'guest', testIgnore: /members\.spec/, use: { baseURL: `http://localhost:${GUEST_PORT}` } },
    { name: 'members', testMatch: /members\.spec/, use: { baseURL: `http://localhost:${MEMBERS_PORT}` } },
  ],
  webServer: [
    serve('guest', GUEST_PORT, { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' }),
    serve('members', MEMBERS_PORT, { VITE_SUPABASE_URL: 'https://supabase.example.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_e2e' }),
  ],
})
