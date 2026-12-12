# Chess Opening Trainer

Chess opening trainer (Italian Game first). Everything runs in the browser, Stockfish included,
with no remote assets. Optional accounts (Supabase Auth + PostgreSQL, Phase 7.5) sync progress,
settings and reviewed games across devices. Without configuration the app is guest-only and fully
local (setup: `docs/SUPABASE_SETUP.md`). Work in progress; see `IMPLEMENTATION_STATUS.md` for the
current phase, real test results and known limitations.

## Install

```powershell
npm install
```

## Develop

```powershell
npm run dev
```

Open http://localhost:5173. The dev server sends COOP/COEP headers so
`window.crossOriginIsolated` is `true` (needed for multithreaded Stockfish).

## Landing page and accounts

With Supabase configured, signed-out visitors get a public landing page at `/` (features, a live
demo board, a recorded Stockfish review of the Opera Game, how it works) and must sign in to use
the app; any app link sends them to `/login` and back afterwards. Without configuration the app
opens directly in guest mode. English and Arabic, light and dark. Details: IMPLEMENTATION_STATUS.md
("Public landing page and onboarding").

## Settings

`/settings` applies and saves every change at once, with a live preview board:

- Board colors, piece set, coordinates, legal-move dots, arrow and circle colors and widths, theme,
  language, sound. Signed in, these follow the account.
- Stockfish threads, hash, lines and depths. Stored on the device only.
- Training progress: export to a file, import (only ever adds), delete. Deleting while signed in
  also deletes it from the account and from the other devices. Games and settings stay.

## What works today (Phase 6)

- **Analysis / Game Review** (`/analysis`): import your last 40 games from Chess.com or Lichess (public
  APIs, no account or key), paste a PGN, import a PGN file or try the bundled sample. Stockfish 19
  analyzes every position in your browser (scan at depth 16, MultiPV 1, then deeper checks of critical moves) and shows a summary (accuracy,
  move-classification table with Brilliant, Great, Book, Best, Excellent, Good, Inaccuracy, Mistake,
  Miss, Blunder), an evaluation graph and a move-by-move review. Reviews are cached in IndexedDB.
- **Alternative variations** everywhere (Free Analysis `/analysis/free`, Review, Explorer, and an
  exploration mode that pauses Learn/Practice without scoring).
- **Stockfish is always on.** Only "Show Best Moves" (what is displayed) can be turned off.
- Accuracy uses Lichess's published method (validated against Lichess's own numbers); classifications use
  Chess.com's published Expected Points bands on the Lichess win-probability curve. Details, sources and the
  benchmark: IMPLEMENTATION_STATUS.md ("Game Review overhaul").

(Phase 5 and earlier features follow.)

- **Languages**: English and Arabic, switched from the sidebar. Arabic uses a right-to-left
  layout. All UI text and all opening content are translated; chess notation stays in Latin
  letters.
- **Piece sounds**: original sounds generated in the browser (move, capture, castle, check, game
  end). Toggle them in the sidebar.

- **Openings** (`/openings`): the opening library. The Italian Game repertoire for White has 14
  variations and 59 validated lines (Giuoco Piano and Pianissimo, Evans Gambit, Two Knights with
  4.d3 and 4.Ng5, Fried Liver, Hungarian, Blackburne Shilling, Paris, Rousseau, 3...h6).
  - Detail page: objectives, plans, coverage counted from the data, traps, sources.
  - Explorer: variation tree, read-only board, move notes with arrows, covered continuations,
    line endpoints and recorded Stockfish checks (score, depth, engine version).
- **Learn** (`/learn`): step through a repertoire line. You get the recommended move with an
  arrow, its explanation, the opponent's idea and the other playable moves. "Show the move"
  demonstrates the move and "Repeat this step" goes back one decision. Alternatives are explained
  but the lesson never silently switches to them.
- **Practice** (`/practice`): find the repertoire moves yourself.
  - Modes: guided practice (four hint levels, retry, reveal) and repertoire drill (no hints, first
    attempts recorded).
  - Scope: one variation, a group, or everything mixed.
  - Opponent replies come from the repertoire: main line, random, weighted, or "my weak spots".
  - The end of a session shows a summary: recall accuracy, completion and engine move quality
    are kept separate. From there you can review your mistakes, train again, or open the final
    position in Analysis.
  - Finished sessions are saved in the browser.
  - A legal move outside the repertoire is never called a chess mistake.
- **Move badges**: book move, best, excellent, good, inaccuracy, mistake, blunder and opening
  mistake. Each badge appears on the move's square and in the move list. When enabled, Stockfish
  classifies your moves in the background (original project thresholds, not Chess.com's). Whether
  a move is correct always comes from the repertoire.
- **Library buttons**: the Opening Library and the detail page start Learn, Practice, Drill, group
  practice and mixed practice directly.
- **Analysis** (`/analysis`): a free movement board (moved here from `/practice`). Moves are not
  graded. The "Opening" section names the position (lichess dataset) and shows where it stands
  in the repertoire. Game review and engine lines on the board arrive in Phase 6.
  - Move by clicking (legal moves are shown) or by drag and drop. Illegal drops snap back.
  - Promotion picker (mouse or keyboard: arrows, Enter, Q / R / B / N, Escape cancels).
  - Right-drag to draw arrows (plain green, Shift red, Ctrl orange, Alt blue); right-click a square
    to mark it; left click clears them.
  - Move list, undo / redo, restart, new game, flip, FEN / PGN import and export.
  - Keyboard: Left / Right (previous / next move), Home / End (first / last move), F (flip).
  - **Engine analysis** (off by default, click "Enable analysis"): full-strength Stockfish 19 in a
    Web Worker, evaluation bar, three candidate lines, best-move arrow, Standard (depth 16) or
    Deep (depth 22). The first start downloads about 99 MB (cached afterwards).

## Stockfish engine

`npm install` copies the engine files from the `stockfish` package into `public/engine/stockfish/`
and verifies their SHA-256 hashes (this also runs before `dev`, `build` and `preview`). To redo it
by hand:

```powershell
npm run engine:prepare
```

- Multi-threaded mode needs cross-origin isolation (COOP/COEP headers, set for `dev` and
  `preview`). Without it the single-threaded full build is used and the engine panel says so.
- Any host serving `dist/` must send the same COOP/COEP headers and serve `.wasm` as
  `application/wasm`.
- Troubleshooting: "Engine WASM ... is missing" means the files were not copied. Run
  `npm run engine:prepare`, then click Retry. The board keeps working without the engine.
- Defaults: up to 8 threads but never more than half the logical cores, 128 MB hash, 3 lines,
  depth 16 (deep 22). Change them in Settings.

## Opening content

Opening data lives in `src/openings/data/`. See `docs/OPENINGS_GUIDE.md` for the model and for
adding openings, variations, branches, endpoints and notes.

```powershell
npm run validate:openings              # validate all opening data (Vitest)
npm run openings:verify-engine         # re-run the recorded Stockfish checks (about 2 min)
npm run openings:import-classification # re-import the lichess names / ECO dataset
```

## Public dev access (Cloudflare quick tunnel)

```powershell
npm run dev:tunnel
```

`scripts/dev-tunnel.ps1` starts Vite in tunnel mode and a Cloudflare quick tunnel, then prints the
public `https://<random>.trycloudflare.com` URL (also copied to the clipboard and written to
`.tunnel/url.txt`). Ctrl+C stops both. It needs `cloudflared`
(`winget install --id Cloudflare.cloudflared`); no Cloudflare account is used, and the URL changes on
every start.

- Live updates: HMR runs over `wss` on 443 through the tunnel; edits reach every open tab without a
  rebuild or tunnel restart (Vite also restarts itself on config changes, the tunnel stays up).
- Cross-origin isolation is kept: COOP/COEP headers pass through Cloudflare and the page is HTTPS, so
  `SharedArrayBuffer` and multithreaded Stockfish work for remote visitors.
- Exposure: Vite listens on `127.0.0.1` only and the tunnel forwards only that port. Only
  `*.trycloudflare.com` host names are accepted (`server.allowedHosts`). Files outside the project
  are refused, and `fs.deny` also blocks `.env*`, keys, `.npmrc`, `.git`, `.claude`, `.vscode`,
  `*.local.*`, logs, `.tunnel` and every `*.md`. The app's source code itself is visible, as on any
  dev server.
- Anyone with the URL can open the dev site while the script runs. Stop it when you are done.

## Checks

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run check   # all of the above
```

End-to-end tests (`e2e/`, Playwright) run the real app and the real Stockfish in a headless browser:

```powershell
npx playwright install chromium --only-shell   # once
npm run e2e
```

They build the app twice into `node_modules/.cache/e2e` (guest on port 4174, with accounts on 4175)
and never use the dev server or `.env.local`. Supabase, Chess.com and Lichess are mocked, and a test
fails if the app makes any other external request or logs an error.

## Project layout

```
src/chess        framework-free rules layer (ChessService, FEN / notation utilities)
src/engine       Stockfish service, UCI parser, worker transport, scores (no React)
src/openings     repertoire graph, service, recognition, classification, opening data (no React)
src/stores       Zustand stores (chess interaction, engine, UI)
src/themes       piece and board themes, highlight precedence
src/components   board, workspace, layout, analysis, ui
src/hooks        board sizing, keyboard shortcuts, active themes
public/pieces    local piece images (see licenses below)
public/engine    engine files (generated by scripts/prepare-engine.mjs, gitignored)
```

## Third-party assets

Piece images: Cburnett by Colin M.L. Burnett (default, GPLv2+, from lichess-org/lila) and Chessnut
by Alexis Luengas (Apache License 2.0), both unmodified. See
`THIRD_PARTY_NOTICES.md` and `public/pieces/<theme>/LICENSE.txt`.

Engine: Stockfish 19 (GPLv3) via stockfish.js 19.0.1, unmodified. The GPL text ships with the
binaries as `Copying.txt`.

Opening names and ECO codes: lichess-org/chess-openings (CC0-1.0). Opening notes are original;
Wikipedia articles were used only to cross-check facts.

(The full troubleshooting guide will be completed in Phase 9.)
