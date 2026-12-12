import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

/**
 * Cross-origin isolation is required for SharedArrayBuffer, which
 * multithreaded Stockfish WebAssembly needs (Phase 3).
 * With COEP "require-corp", every subresource must be same-origin
 * (or opt in via CORP/CORS), so all assets are served locally.
 */
const crossOriginIsolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

/**
 * Public dev access through a Cloudflare quick tunnel (scripts/dev-tunnel.ps1 sets COT_TUNNEL=1).
 * - Only *.trycloudflare.com host names are accepted besides localhost (DNS-rebinding guard).
 * - The page is served over HTTPS on 443, so the HMR client connects with wss on 443; if that
 *   fails Vite falls back to the direct localhost socket, so local tabs keep working too.
 * - Vite listens on 127.0.0.1 only (explicit IPv4 so cloudflared and the script reach it; Node
 *   would otherwise pick ::1): the tunnel reaches it locally, the LAN does not.
 * - Extra deny rules on top of Vite's defaults keep repo internals out of reach.
 */
const tunnel = process.env.COT_TUNNEL === '1'
const tunnelServer = tunnel
  ? {
      host: '127.0.0.1',
      allowedHosts: ['.trycloudflare.com'],
      hmr: { protocol: 'wss', clientPort: 443 },
      fs: {
        deny: [
          // Vite defaults (fs.deny replaces them, so they are repeated here).
          '.env',
          '.env.*',
          '*.{crt,pem,key,p12,pfx,cer,der}',
          '.npmrc',
          '.yarnrc.yml',
          // Repo internals and local tooling.
          '**/.git/**',
          '**/.claude/**',
          '**/.vscode/**',
          '**/*.local.*',
          '**/*.log',
          '**/.tunnel/**',
          // Project notes and docs (CLAUDE.md holds personal working notes); the app imports none.
          '**/*.md',
        ],
      },
    }
  : {}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: {
    port: 5173,
    strictPort: true,
    headers: crossOriginIsolationHeaders,
    ...tunnelServer,
  },
  preview: {
    port: 4173,
    strictPort: true,
    headers: crossOriginIsolationHeaders,
  },
  // Copyright and licence texts of every bundled package, shipped with the site.
  build: { license: { fileName: 'THIRD_PARTY_LICENSES.md' } },
  worker: { format: 'es' },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    // Tests never use a developer's .env.local: no cloud unless a test injects fake ports.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
})