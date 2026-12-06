/**
 * Copies the verified full-strength Stockfish 19 WASM builds from the pinned npm
 * package (node_modules/stockfish/bin) into public/engine/stockfish/, so the dev
 * server, `vite build` and `vite preview` serve them locally.
 *
 * - Only the two full-strength builds are copied (multi-threaded + single-threaded).
 *   Lite and ASM builds are never copied.
 * - Every file is checked against the SHA-256 published on the stockfish.js v19.0.1
 *   GitHub release before it is copied. A mismatch aborts with a non-zero exit code.
 * - The GPL v3 text (Copying.txt) is copied next to the binaries so the license
 *   always travels with them (including dist/).
 * - Idempotent: when a stamp file shows the same verified files are already in
 *   place (same sizes), nothing is copied or hashed again.
 *
 * Usage: node scripts/prepare-engine.mjs [--force]
 * Runs automatically before `npm run dev`, `npm run build` and `npm run preview`.
 */
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, copyFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PACKAGE_DIR = join(ROOT, 'node_modules', 'stockfish')
const OUT_DIR = join(ROOT, 'public', 'engine', 'stockfish')
const STAMP_FILE = join(OUT_DIR, '.prepared.json')

const EXPECTED_PACKAGE_VERSION = '19.0.1'

/** SHA-256 values from https://github.com/nmrugg/stockfish.js/releases (v19.0.1). */
const FILES = [
  { source: 'bin/stockfish-19.js', sha256: '623ee70a10d6dc202375127b49e2e1822635f9ab07693ae7be28e50a787f6218' },
  { source: 'bin/stockfish-19.wasm', sha256: 'a599d78d72e0722d8895be84aca8b492d12e8bba3cdfcbcbc4a64017888c6667' },
  { source: 'bin/stockfish-19-single.js', sha256: '8071dee87312f74805a859de933e1a1ef465579ab1a51fbd597388cdce9d444d' },
  { source: 'bin/stockfish-19-single.wasm', sha256: '991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740' },
  // License text shipped inside the npm package; not part of the release assets.
  { source: 'Copying.txt', sha256: null },
]

const force = process.argv.includes('--force')

function fail(message) {
  console.error(`[prepare-engine] ERROR: ${message}`)
  process.exit(1)
}

function baseName(path) {
  return path.split('/').pop()
}

function sha256(path) {
  return new Promise((resolvePromise, reject) => {
    const hash = createHash('sha256')
    createReadStream(path)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolvePromise(hash.digest('hex')))
  })
}

function readStamp() {
  try {
    return JSON.parse(readFileSync(STAMP_FILE, 'utf8'))
  } catch {
    return null
  }
}

function isUpToDate(stamp) {
  if (!stamp || stamp.packageVersion !== EXPECTED_PACKAGE_VERSION) return false
  return FILES.every(({ source }) => {
    const name = baseName(source)
    const target = join(OUT_DIR, name)
    const entry = stamp.files?.[name]
    return entry && existsSync(target) && statSync(target).size === entry.size
  })
}

async function main() {
  if (!existsSync(PACKAGE_DIR)) {
    fail('node_modules/stockfish is missing. Run `npm install` first.')
  }
  const pkg = JSON.parse(readFileSync(join(PACKAGE_DIR, 'package.json'), 'utf8'))
  if (pkg.version !== EXPECTED_PACKAGE_VERSION) {
    fail(`expected stockfish@${EXPECTED_PACKAGE_VERSION}, found ${pkg.version}. Reinstall the pinned version.`)
  }

  if (!force && isUpToDate(readStamp())) {
    console.log('[prepare-engine] Stockfish 19 assets already prepared (public/engine/stockfish).')
    return
  }

  mkdirSync(OUT_DIR, { recursive: true })
  const stamp = { packageVersion: EXPECTED_PACKAGE_VERSION, files: {} }

  for (const { source, sha256: expected } of FILES) {
    const from = join(PACKAGE_DIR, source)
    if (!existsSync(from)) fail(`missing package file ${source}`)
    const actual = await sha256(from)
    if (expected !== null && actual !== expected) {
      fail(`SHA-256 mismatch for ${source}: expected ${expected}, got ${actual}`)
    }
    const name = baseName(source)
    copyFileSync(from, join(OUT_DIR, name))
    const size = statSync(from).size
    stamp.files[name] = { size, sha256: actual }
    const check = expected === null ? "copied (license text, no published hash)" : "SHA-256 verified and copied"
    console.log(`[prepare-engine] ${name} (${(size / 1048576).toFixed(2)} MB) ${check}`)
  }

  writeFileSync(STAMP_FILE, `${JSON.stringify(stamp, null, 2)}\n`)
  console.log('[prepare-engine] Done.')
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)))
