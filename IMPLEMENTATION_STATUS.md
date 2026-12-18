# Implementation Status

_Last updated: 2026-12-15. Phases 1 to 10 done and approved; post-Phase 10 work (Game Review v3 to v5,
hosting, colours, landing polish, Puzzles) done and live. See "Current state" below first._

## Current state (2026-12-15)

- **Live:** https://chess-opening-trainer-five.vercel.app (members-only when Supabase is configured;
  `/analysis` and `/analysis/free` open to visitors). Every push of `master` to `origin/main` deploys.
  Last pushed commit: `41a737b`. Branch `master`.
- **Last full checks (2026-12-15, real runs):** `npm run check` (typecheck, lint, 80 test files /
  947 tests, build) passed; `npm run e2e` 41 passed. The build's "chunks larger than 500 kB" warning
  is known (lichess-openings, backdrop.scene, index chunks).
- **Architecture in one paragraph:** framework-free domain layers (`src/chess` rules and checkmate
  marks, `src/openings` repertoire graph, `src/training`, `src/review` + `src/games` Game Review and
  import, `src/progress` mastery and spaced repetition, `src/puzzles`, `src/engine` Stockfish 19 WASM
  in a Web Worker behind EngineService), Zustand stores as bridges (`src/stores`), React features under
  `src/features` and shared components under `src/components` (board, workspace, layout, ui). Storage is
  LocalStorage/IndexedDB scoped per account (`src/storage/storage-scope.ts`); optional Supabase sync
  (`src/cloud`). Routes are lazy (`src/app/routing/lazy-pages.ts`). English and Arabic (RTL) text in
  `src/i18n`.
- **Features done:** opening library (Italian Game), Learn, Practice, move classification, Play vs
  Computer, Game Review (algorithm v5) with variations and import from Chess.com / Lichess, analysis
  board, progress and spaced repetition, accounts and sync, landing page, settings (themes, engine,
  export/import/reset), admin dashboard, Puzzles (600 Italian Game puzzles, goals, hints, Retry, focus
  mode, move navigation), check and checkmate marks on every board.
- **Recent changes (2026-12-15):** Puzzles P1 and P2 and their refinements (bigger, centred board;
  goal card; Retry; focus mode; move navigation); checkmate effect iterations `cb19b66`, `32aab5f`,
  `cf38a95`, `63513b4`, `726fb9d`, `0753695`, `290cbc7`, `41a737b` (see Puzzles P2 below), then the
  final, approved one: a small "#" checkmate badge on the mated king's square, no square colours.
- **2026-12-16 (user request, approved):** `/analysis/free` keeps the board itself in the middle of the
  page (`centerBoard`; the balancing column in `ChessWorkspace` now makes up for the evaluation bar,
  which stays on the board's left in both languages, so it is panel width minus the bar in English and
  plus the bar in Arabic; with too little room it gives way and the board keeps its size). The panel is
  quieter: one header row (back arrow, title, the free play note) instead of five, and the engine's
  Stop / Restart are icons next to its status (also in Game Review). e2e: `e2e/board.spec.ts`.

- **2026-12-16 (user request, awaiting approval): Explorer panel, one line in focus.** On desktop
  (`ExplorerPanel`, `data-testid="explorer-focused"`) the panel shows only a back link to the opening,
  the variation name, a line picker (`line-picker`: the current line's name; it opens the variation's
  lines and the variation tree), the line progress, the move list, the navigation row and the current
  move with its main explanation. Chips, "About", threat / plan / warning, the recorded engine check
  ("Details") and the other moves ("Other moves here") are collapsed. At the end of a line (desktop and
  phone) the endpoint card offers "Train this line" (Learn on that line, `learnHref`; the variation if
  the line has a trainee mistake), "Next line" (next in the variation's line list) and "Next variation"
  (next in tree order, `nextVariationOf` in `opening-view.utils.ts`). New strings `explorer.backTo`,
  `changeLine`, `otherLines`, `lineComplete`, `whatNext`, `trainLine`, `nextLine`, `nextVariation`,
  `details` (EN + AR). Tests in `openings-ui.test.tsx`. Checked in the browser at 1600x900 and 375x812,
  English and Arabic.

## Known issues (current)

- Puzzle results stay on the device (`cot.puzzles`), not synced to the cloud.
- `docs/SPEC.md` and `docs/PHASE2_SPEC.md` still missing.
- Older limitations: see "Known limitations" below.

## Working agreement

- Claude Code works directly in the repo (Windows, PowerShell, Node 26). Commands and checks are
  run for real; results below are from actual runs, never assumed.
- Small batches. After each batch: report real results, wait for the user's confirmation.
- No backend, no auth, no paid APIs, no external DB, no remote assets (COEP would block them anyway).
- Do not implement later-phase features early. Do not change dependency versions without a verified
  compatibility problem.

## Phase status

| Phase | Scope                                  | Status                                     |
| ----- | -------------------------------------- | ------------------------------------------ |
| 1     | Foundation, design system, shell, docs | Done, verified                             |
| 2     | Layout + functional chessboard         | Done (2.1 to 2.6)                          |
| 3     | Stockfish integration                  | Done, approved                             |
| 4     | Italian Game repertoire + library      | Done, approved 2026-12-06                  |
| 5     | Learn + Practice + move classification | Done 2026-12-06                            |
| 6     | Game Review, variations, Play          | Done 2026-12-06                            |
| 7     | Progress + spaced repetition           | Done 2026-12-10 (7.1 to 7.4)               |
| 7.5   | Accounts + cloud sync (Supabase)       | Done, approved 2026-12-11                  |
| 7.6   | Public landing page and onboarding     | Done, approved 2026-12-11                  |
| 8     | Settings + persistence                 | Done, approved 2026-12-12                  |
| 9     | Testing, performance, polish, docs     | Done, approved 2026-12-12                  |
| 10    | Admin dashboard                        | Done, approved 2026-12-12 |
| after | Review v3-v5, hosting, colours, landing, Puzzles | Done and live 2026-12-15; checkmate badge approved 2026-12-15 |

Git history up to Phase 4 (branch `master`; `git log` has the rest): `4dfe9a5` Phase 1 + 2.1 + 2.2, `9d78320` 2.3, `9f8a335` 2.4,
`2f16c35` 2.5, `9e2f475` 2.6, `18c502e` Cburnett pieces, `2c90e18` engine core,
`f0fb460` workspace engine integration, `26d546a` Phase 3 docs, `a6ad500` Phase 3 approval,
`e7ac4c4` opening domain layer, `4b08c30` Italian Game data, `6092aa2` opening UI, then the
Phase 4 docs commit.

## Phase 2 summary

| Batch | Delivered                                                                                       |
| ----- | ----------------------------------------------------------------------------------------------- |
| 2.1   | Framework-free chess domain layer (`src/chess`): `ChessService`, FEN/notation utils, typed results |
| 2.2   | Zustand chess store, theme registry (pieces + board + highlight precedence), modern piece set      |
| 2.3   | Interactive board (react-chessboard 5.12.4), promotion dialog, store-owned arrows and marks       |
| 2.4   | Responsive `ChessWorkspace` on `/practice`: player bars, captured pieces, inactive eval bar       |
| 2.5   | Right panel: status, SAN move list, controls, FEN/PGN import/export, keyboard shortcuts           |
| 2.6   | Extra rule-coverage tests, manual browser checklist, docs, Phase 3 handoff                         |

`/practice` currently hosts a clearly labeled **free movement board preview**. It is not a training
mode: no repertoire checks, nothing recorded. Real practice arrives in Phase 5.

## Architecture and public API

### Layers

```
ChessService (src/chess)      rules authority + timeline (startFen, moves, redo, cursor)
   ↓ immutable GameSnapshot
chess store (src/stores)      interaction state only: selection, legal targets, pending
                              promotion, orientation, annotations, check square, last error
   ↓ selectors
components                    board, workspace, panel: render state, forward user intent
themes (src/themes)           presentational data: piece assets, board colors, highlights
```

The board never decides legality. Rejected drops snap back; every move goes through
`ChessService.move()`.

### `ChessService` (src/chess/chess.service.ts)

`getSnapshot()`, `getFen()` (displayed), `getLiveFen()`, `getLegalMoves(square?)`, `exportPgn()`
(whole live timeline), `newGame()`, `restart()`, `loadFen()`, `loadPgn()`, `move({from,to,promotion?})`,
`undo()`, `redo()`, `goTo(index)`, `goToStart/Previous/Next/Live()`. Failed operations never change
state. Error codes: INVALID_FEN, INVALID_PGN, INVALID_NOTATION, INVALID_INDEX, ILLEGAL_MOVE,
WRONG_TURN, PROMOTION_REQUIRED, GAME_OVER, NOT_LIVE, NOTHING_TO_UNDO, NOTHING_TO_REDO.
Helper added in 2.2: `findKingSquare(fen, color)` (FEN parsing, used for the check highlight).

### Chess store (src/stores/chess.store.ts)

- `createChessStore(service?)` returns an isolated vanilla store (tests, future multiple boards);
  `chessStore` / `useChessStore(selector)` is the app instance. Chess state is **not persisted**;
  `ui.store.ts` (`cot.ui`) is untouched.
- State: `snapshot`, `selectedSquare`, `legalTargets`, `pendingPromotion`, `orientation`,
  `annotations`, `checkSquare`, `lastError`.
- Actions: `selectSquare` (click-to-move), `clearSelection`, `tryMove(from,to)` returning
  `'moved' | 'promotion-pending' | 'rejected'`, `confirmPromotion`, `cancelPromotion`, `undo`, `redo`,
  `restart`, `newGame`, `loadFen`, `loadPgn` (boolean), `exportPgn`, `goTo`, `goToStart/Previous/Next/Live`,
  `flipBoard`, `setOrientation`, `toggleUserArrow`, `toggleUserSquare`, `setAnnotations(owner, list)`,
  `clearAnnotations(owner?)`, `clearError`.
- Promotion relies on the service's `PROMOTION_REQUIRED` error, so the store has no rules of its own.
- Annotations have an owner: `'user' | 'hint' | 'engine'`. A position change clears only `user`
  annotations; hint/engine layers are replaced by their owners via `setAnnotations`. Navigation
  that does not change the displayed position keeps everything.

### Themes (src/themes)

- `PieceTheme {id, displayName, assetBasePath, pieces, license}`; `BoardTheme {id, displayName,
  light, dark, selected, lastMove, check, legalMoveDot, legalCaptureRing, annotationColors,
  squareMarkColors}`. Piece themes: `cburnett` (default) and `modern` (Chessnut, kept registered).
  Board theme: `green`. See "Piece theme change" below.
- `pieceAssetUrl(theme, code)` is the only place that builds a piece URL. Board, captured pieces and
  promotion dialog all render through `PieceImage`. Active themes come from
  `src/hooks/useActiveThemes.ts` (Phase 8 plugs the persisted choice in there).
- Highlight precedence (`src/themes/highlight.ts`): fill `check > selected > lastMove`, then a legal
  marker (dot / capture ring) on top, then square marks, then arrows. A test enforces that the board
  colors equal the CSS tokens `--color-board-light` / `--color-board-dark`.

### Components

- `components/board`: `ChessBoard` (react-chessboard v5 `options` API), `PromotionDialog`,
  `PieceImage`, `CapturedPieces`, pure helpers in `board.mapping.ts`.
- `components/workspace`: `ChessWorkspace` (board stage + panel slot), `PlayerBar`,
  `FreeMovementPanel`, `GameStatus`, `MoveHistory`, `WorkspaceControls`, `PositionIO`.
- `components/analysis/EvalBarPlaceholder`: inactive bar, no fill, no numbers.
- Hooks: `useBoardSize` (ResizeObserver, pure `computeBoardSize`), `useBoardShortcuts`
  (Left/Right/Home/End/F), `useActiveThemes`.

## Key decisions (Phase 2)

1. **Store-owned arrows.** react-chessboard keeps drawn arrows in internal component state. Its
   drawing is disabled (`allowDrawingArrows: false`); right-drag is handled in `ChessBoard` and stored
   in the chess store, so user, hint and engine arrows share one source of truth. Colors: plain =
   green, Shift = red, Ctrl = orange, Alt = blue. Right-click on one square marks it. Left click clears
   user annotations.
2. **Overlays never replace square colors.** react-chessboard applies `squareStyles` to a full-size
   layer above the base color, so highlights are translucent `background-image` layers.
3. **Handlers read fresh store state** (`store.getState()`), because react-chessboard can hold an
   older drop handler during a drag. Arrow drawing uses a ref for the same reason.
4. **Board sizing in JS** (`useBoardSize`): wide layouts (lg, 1024px+) fit width and height with no
   page scroll; narrow layouts stack and size the board by width.
5. **Sidebar is icon-only below 1024px** so narrow layouts keep a large board; the persisted
   collapse preference applies from 1024px up.
6. **Exported FEN = displayed position; exported PGN = whole live game**, matching the service.
7. **Clipboard failures are handled**: the text is selected and the user is told to press Ctrl+C.

## Third-party assets and licenses

| Asset                         | Source                                                    | License                       |
| ----------------------------- | --------------------------------------------------------- | ----------------------------- |
| `public/pieces/cburnett/*.svg` | Cburnett by Colin M.L. Burnett, github.com/lichess-org/lila `public/piece/cburnett` @ `5b44d719` | GPLv2+ |
| `public/pieces/modern/*.svg`  | Chessnut by Alexis Luengas, github.com/LexLuengas/chessnut-pieces @ `2b8eaf14` | Apache License 2.0 |

Files are unmodified. Full license text and attribution: `public/pieces/<theme>/LICENSE.txt` and
`THIRD_PARTY_NOTICES.md`. Licenses were verified at the source before downloading (Chessnut:
LICENSE.txt + COPYRIGHT.txt; Cburnett: lila `COPYING.md`, GPLv2+, GPL v2 text from gnu.org).
Every SVG was validated (real `<svg>` root, no HTML, no scripts, no external references).

### Piece theme change (after Phase 2, user decision, 2026-12-06)

The default piece theme is now **Cburnett** (the Lichess default set). This user decision overrides
the earlier amendment that excluded classic-style and GPL sets. Chessnut stays registered as
`modern`. Source: lila `public/piece/cburnett` at commit `5b44d719ec5913dd62aa965f4b8d21e60a00c2c1`,
files already named `wK.svg` to `bP.svg`, copied byte-for-byte. The user chose the lila copies
under GPLv2+; the same artwork on Wikimedia Commons is also offered under GFDL, BSD 3-clause and
CC BY-SA 3.0. GPLv2+ obligations: keep the notice and license text with the files and offer the
source (the SVGs are their own source). Only the registry changed (`src/themes/pieces/cburnett.ts`,
`DEFAULT_PIECE_THEME_ID`); board and component code is untouched and still resolves images through
`pieceAssetUrl()`.

## Test results (real runs, 2026-12-06)

| Check                  | Result                                         |
| ---------------------- | ---------------------------------------------- |
| `npm run typecheck`    | Passed                                         |
| `npm run lint`         | Passed, zero warnings                          |
| `npm test`             | 12 files, 195 tests passed                     |
| `npm run build`        | Passed (vite 8.4.1)                            |
| Playwright e2e         | Not run (deferred to Phase 9, browser not installed) |

Test files: chess.service (39), chess.store (43), position.utils (15), notation.utils (15),
themes (19), board.mapping (12), PromotionDialog (9), ChessBoard smoke (3), workspace (11),
panel (23), App (4), navigation (2).

jsdom limits: drag-and-drop (dnd-kit pointer sensors) and right-drag arrows need real pointer
events and layout, so they are not unit-tested. They are covered by store tests plus the manual
browser checklist below. `ChessBoard.test.tsx` is a smoke test only, on purpose.

## Manual browser checklist (dev server, in-app browser, 2026-12-06)

| Item                                                                     | Result |
| ------------------------------------------------------------------------ | ------ |
| Cburnett pieces render (board, captured pieces, promotion dialog), no broken images, all requests localhost | OK |
| Click-to-move with legal dots and capture rings                         | OK     |
| Drag-and-drop capture; dragging the wrong side is blocked               | OK     |
| Castling both sides by real clicks (`4. O-O ... 6... O-O-O`)            | OK     |
| En passant by real drag (`exd6`, captured pawn recorded)                | OK     |
| Promotion dialog: queen via keyboard, knight via click, flipped board   | OK     |
| Check glow, checkmate (Black wins), stalemate, threefold repetition     | OK     |
| Undo / redo / move list click / last move buttons                       | OK     |
| Keyboard shortcuts: each key acts once under StrictMode; ignored in inputs | OK  |
| FEN/PGN round trip through the UI (export, new game, import): identical | OK     |
| Invalid FEN shows an inline error, game unchanged                       | OK     |
| Clipboard denied: fallback message + text selected                      | OK     |
| Arrows (green / Shift red / Alt blue square mark), left click clears    | OK (synthetic right-button events) |
| Layouts 1920x1080 (952px board), 1440x900 (764), 1366x768 (640), 1280x720 (592): no scroll, no horizontal overflow | OK |
| Layouts 768x1024 (656), 390x844 (286): stacked, no horizontal overflow   | OK     |
| Console errors                                                            | None   |
| Network: all 71 requests to localhost:5173, no external requests         | OK     |
| `crossOriginIsolated` and SharedArrayBuffer still available              | OK     |

## Phase 3: Stockfish integration (2026-12-06)

### Engine distribution (verified)

- npm package `stockfish@19.0.1` (stockfish.js by Nathan Rugg, a WASM build of official Stockfish 19,
  upstream commit `edb0d9db6731067ec50ce619ff372b463bc4dd5d`). Only the **Full** flavors are used:
  `stockfish-19.js/.wasm` (multi-threaded) and `stockfish-19-single.js/.wasm` (single-threaded,
  same network). The Lite flavors (smaller, weaker network) and the ASM-JS build are never used.
- Evidence of full strength, from the running engine: `id name Stockfish 19 WASM Multithreaded`,
  `EvalFile` default `nn-1a298aa575a0.nnue` (the full Stockfish 19 network), Threads max 32, MultiPV
  max 256. The network is embedded in the WASM: the browser fetches only the `.js` and `.wasm` files.
  `UCI_LimitStrength false`, `Skill Level 20` and `Ponder false` are set explicitly at startup.
- Asset sizes: `stockfish-19.wasm` 99,076,105 bytes, `stockfish-19-single.wasm` 99,169,054 bytes,
  scripts 33,326 / 28,130 bytes, `Copying.txt` (GPLv3) 35,821 bytes.
- `scripts/prepare-engine.mjs` copies these files from `node_modules/stockfish/bin` to
  `public/engine/stockfish/` and checks SHA-256 against fixed values (fails on mismatch or on a
  package version other than 19.0.1). It runs from `postinstall`, `predev`, `prebuild` and
  `prepreview`, or by hand with `npm run engine:prepare` (`-- --force` to recopy). The folder is
  gitignored: engine binaries are never committed.

### Architecture

```
React components ──► engine.store (Zustand) ──► EngineService ──► EngineTransport ──► Worker (stockfish.js)
                          ▲  follows chess.store snapshot       (framework-free)     (Blob-URL classic worker)
```

- `src/engine/uci.parser.ts`: strict UCI line parser (id, option, uciok, readyok, info incl. bounds,
  mate, MultiPV, PV; info string; bestmove incl. `(none)`).
- `src/engine/engine.transport.ts`: the only code that knows how stockfish.js loads. It fetches the
  script, rejects HTML (SPA fallback), checks the WASM with a HEAD request (must be
  `application/wasm`; a missing WASM otherwise makes the worker hang silently), then starts the
  worker from a same-origin **Blob URL** with the WASM URL in the hash. Reason: the embedded Chromium
  used for verification refuses nested pthread workers started from a network URL, while nested
  Blob-URL workers work. The script bytes are unmodified.
- `src/engine/engine.service.ts`: lifecycle `uci → uciok → setoption (Threads on MT, Hash, MultiPV,
  strength options) → isready → ready`. Lazy, idempotent `init()`, build fallback MT → ST with a
  visible reason, timeouts (handshake 90 s, ready 20 s, stop 4 s, search 180 s), `retry()`,
  `dispose()`. One running search plus one pending request (latest wins): a new request sends `stop`
  once and waits for that search's `bestmove` before sending the next `position`/`go`; infos after
  `stop` are ignored. Options and `ucinewgame` change only between searches, behind an `isready`
  barrier. A stop timeout or a crash replaces the worker; output of dead workers is ignored.
- MultiPV aggregation: a depth is published only when lines 1..min(MultiPV, legal moves) all
  arrived; bound scores are skipped; PVs are converted to SAN on a temporary board
  (`uciLineToSan`); emission is throttled (150 ms).
- `src/engine/score.ts`: UCI scores are side-to-move; everything shown is converted to White's
  perspective (`toWhiteScore`). Mate scores keep moves + winner. Bar fill
  `0.5 + 0.45·tanh(cp/400)` is a bounded visual mapping, not a win probability; mate fills fully.
- `src/stores/engine.store.ts`: off by default; the service (one worker for the session) starts on
  the first "Enable analysis". It follows the chess store: on every displayed-position change the old
  evaluation and engine arrow are cleared at once, the search is cancelled, and after a 150 ms
  debounce the **displayed** position is analyzed as `startFen + history prefix` (history browsing
  analyzes the historical position). Results are accepted only for the latest search id AND the
  position on screen. Bounded LRU cache (64 results). Checkmate/stalemate/draws come from the rules
  (ChessService), never from the engine. The best-move arrow is written under owner `engine`
  (blue), so user arrows and squares are never touched; disabling or leaving the page removes only it.
- UI: `EvalBar` (real result only; no fill without one; follows board orientation), `EnginePanel`
  (status badge, build/threads/hash, single-threaded notice, error with Retry and "the board keeps
  working", Enable/Disable, Stop, Restart, Standard 16 / Deep 22, best-move arrow toggle, MultiPV
  candidate lines with SAN, depth and kN/s). Wired into `/practice` only.
- Config (`src/engine/engine.config.ts`): Threads 2 (capped at half the cores and 4), Hash 64 MB,
  MultiPV 3, depth 16 standard / 22 deep / 30 max. User-facing settings: Phase 8.2.

### Browser requirements

Multi-threaded mode needs `crossOriginIsolated` (COOP/COEP, configured for dev and preview) and
SharedArrayBuffer. Without them the single-threaded Full build is used and the panel says so. A
production host must send the same COOP/COEP headers and serve `.wasm` as `application/wasm`.

### Licensing

Stockfish is GPLv3. `Copying.txt` is copied next to the binaries and lands in `dist/engine/stockfish/`.
See `THIRD_PARTY_NOTICES.md` for source links. Distributing a build of this app means distributing
GPLv3 binaries: keep the notice and the source references with it.

### Test results (real runs, 2026-12-06)

- `npm run typecheck`: passed. `npm run lint`: passed (no warnings).
- `npm test`: **17 files, 279 tests passed**. New in Phase 3: `uci.parser.test.ts`,
  `engine.score.test.ts`, `engine.service.test.ts` (mock transport: handshake, fallback, timeouts,
  cancellation, stale results, stop timeout, crash/retry, dispose), `engine.store.test.ts` (real
  service + chess store + mock transport: disabled = no worker, history prefix, White perspective,
  rapid navigation, cache, checkmate without engine, user arrows untouched, error + retry, StrictMode
  connect/disconnect), `evalBar.test.tsx` (bar state, orientation, mate, terminal, panel).
  No unit test loads the WASM.
- `npm run build`: passed (Vite 8.4.1; JS 451.76 kB, gzip 142.71 kB; engine files copied to `dist`).

### Real browser results (in-app Chromium, 1440×900, 12 cores)

Dev server (`npm run dev`, :5173):

- Start position, depth 16, MultiPV 3: +0.26 (e4 / d4 / Nf3), ~714 kN/s, engine arrow e2→e4.
- Deep mode: depth 22 in 3.95 s at ~835 kN/s. Re-enabling showed the cached depth-22 result.
- Threads benchmark (3 s movetime): 1 thread ~390 kN/s (depth 23), 2 threads ~818 kN/s (depth 26).
- Startup: `uciok` ~0.8 s after the worker starts (WASM cached).
- Mate in 1 for either side shown as "White/Black mates in 1"; Fool's mate shows "Black has won"
  with no engine call; stalemate shows a draw; a position with one legal move shows one line.
- Rapid navigation (12 back, 5 forward): no stale result shown; final analysis matches the board.
- User arrows/squares survive engine updates; flip moves the bar fill, not the arrow squares.
- Missing WASM files: error with Retry shown in under 2 s, board stays playable; after restoring the
  files, Retry recovered on the multi-threaded build (depth 16, +0.30).

Production preview (`npm run build` + `npm run preview`, :4173):

- `crossOriginIsolated` true, `.wasm` served as `application/wasm` with COOP/COEP, multi-threaded
  build with 2 threads / 64 MB, depth 16 +0.29 (e4 / Nf3 / d4) at ~632 kN/s.
- First enable with an empty cache took roughly 5–10 s to the first result (99 MB WASM download and
  compile); later positions are sub-second at depth 16.
- No console messages; every request went to `http://localhost:4173`.

### Phase 3 limitations

- First load downloads ~99 MB (once per browser cache). No progress percentage is shown (only
  "Loading").
- The single-threaded Full build was verified directly on preview (raw worker probe: `id name Stockfish 19 WASM`,
  same `nn-1a298aa575a0.nnue`, uciok ~4.6 s uncached, depth 12 +0.32 e4), but the automatic
  MT → ST fallback was exercised in unit tests only (the verification browser is cross-origin
  isolated).
- Engine settings (threads, hash, lines, depth) are user-editable since Phase 8.2.
- The engine store keeps its worker alive for the session after the first enable.
- The Blob-URL loader means the engine script is fetched by the page, then run; a strict CSP would
  need `worker-src blob:`.

## Known limitations

- Right-drag arrows were verified with synthetic mouse events; the browser tool cannot press the
  right button. Worth a quick manual try.
- A click that lands during the 180 ms move animation can be ignored (seen only with automated
  rapid clicks).
- In a hidden or background browser tab, ResizeObserver callbacks are delayed, so the board resizes
  only when the tab is visible again.
- New game / Restart have no confirmation and cannot be undone.
- With Import/Export open on short screens, the move list gets small (the panel scrolls).
- PGN exports from a FEN start include chess.js default headers (`[Event "?"]`, `SetUp`, `FEN`).
- PGN import keeps the main line only; comments and variations are dropped.
- Moving a piece by keyboard works (checked 2026-12-12; earlier notes said it did not) but is slow:
  focus, Enter, arrows in fixed 25 px steps from dnd-kit's sensor, Enter. A whole square per key press
  would need a keyboard mode of our own. Left / Right also step through the game.
- `docs/SPEC.md` and `docs/PHASE2_SPEC.md` do not exist yet (original prompts not in the repo).

## Open bugs

- No functional bugs open.
- The inflated Game Review accuracy reported on 2026-12-07 was fixed by the Game Review overhaul
  (algorithm v2, see "Game Review overhaul" below).

## Phase 4: Opening repertoire system and Italian Game library (2026-12-06)

### Architecture (`src/openings`, framework-free, no engine or React imports)

- `position-key.ts`: canonical opening keys (placement, side to move, castling, en passant only
  when a capture is legal; counters ignored). Separate from engine cache keys.
- `opening.types.ts`: authoring types (opening, variation, line, notes, roles, endpoints, engine
  check requests) and the derived graph types.
- `line.parser.ts`: numbered SAN replay with chess.js (exact SAN, move numbers checked).
- `repertoire.graph.ts`: builds the position graph from the lines (transpositions share nodes,
  cycle check per line, orphan check) and validates everything (see docs/OPENINGS_GUIDE.md §6).
  Contextual roles per (variation, move); main-track coherence (one primary White move per
  position). End positions of lines that transpose into another variation belong to the target.
- `repertoire.service.ts`: variations, ancestry, lines, principal/trap lines, continuations with
  roles, primary/alternative/opponent moves, notes (variation-specific, with fallback),
  endpoints, variation matching (most specific or ambiguous with common ancestor),
  transpositions, coverage metrics.
- `opening.matcher.ts`: recognition of a displayed history: `in-repertoire` (approach flag,
  match, transposed flag, endpoint lines), `left-repertoire` (last match, leaving move),
  `not-in-repertoire`; plus the lichess classification of the deepest named position.
- `classification/`: lichess-org/chess-openings (CC0-1.0, commit
  `48a8c0e733facfdc9a3723fe882e51ec28014074`): 3,865 positions, lazy chunk.
- `engine-checks.ts`: typed access to the recorded engine checks.
- `repertoire.registry.ts`: registered openings; throws `RepertoireValidationError` on issues.

### Italian Game content (`src/openings/data/italian-game`, data v1.0.0)

Modules: Fundamentals (with Philidor, Petrov, Damiano trap), Giuoco Piano (grouping), Classical
4.c3/d4 (aggressive track, incl. Greco and Krause lines), Giuoco Pianissimo (main track, three
move orders), Evans Gambit (aggressive), Two Knights (grouping), Quiet 4.d3, Knight Attack 4.Ng5
(aggressive), Fried Liver (aggressive), Hungarian Defense, Blackburne Shilling Gambit, Paris
Defense 3...d6, Rousseau Gambit 3...f5, Anti-Fried Liver 3...h6.

Measured coverage (`RepertoireService.coverage()`): 14 variations, 59 lines (12 principal,
9 trap), 394 positions, 401 moves, 196 prepared opponent replies, 18 opponent branch points,
251 annotated moves, 58 distinct endpoints, 8 transposition positions, longest main line 13
moves. Names and ECO codes of all 13 named variation starts match the dataset (test).

### Engine verification (scripts/verify-engine-claims.mjs, real run)

Stockfish 19 WASM, network `nn-1a298aa575a0.nnue`, npm `stockfish` "single" build (full NNUE,
single thread, 64 MB hash). 17 claim checks at depth 20; audit of 167 White repertoire moves at
depth 14 (threshold 60 cp), about 116 s.

The first run contradicted several authored claims and lines. Fixed before commit:
Fried Liver main line now 9.O-O (9.Qe4 kept as an alternative whose recorded check favours
Black), Blackburne Shilling main line now 5.O-O (5.c3 lines kept as alternatives), Rousseau main
line 9...Ng6 instead of the blunder 9...Bf5, Rousseau 4...d6 answered by 5.Ng5, Levenfish and
Blackburne 5.Bxf7+ evaluations rewritten. Remaining audit flags (2): 9.Qe4 and 5.c3, both
intentional alternatives whose notes say a better move exists.

### UI

- `/openings`: library with board preview and graph-derived numbers.
- `/openings/:openingId`: objectives, ideas, coverage, variations by category, traps, sources and
  engine metadata.
- `/openings/:openingId/explore?variation=&line=`: variation tree, lines, read-only board on its
  own chess store (`ChessBoard interactive={false}`), keyboard navigation, notes with teaching
  arrows (owner "hint"), continuations with roles (clicking switches line), endpoints with
  transposition links, recorded engine checks.
- `/practice`: "Opening" section (lazy classification + repertoire status), recomputed for every
  displayed position (moves, undo/redo, navigation, restart, FEN/PGN import, custom FEN).
- No Learn/Practice training buttons were added (Phase 5).

### Test results (real runs, 2026-12-06)

- `npm run check`: typecheck passed, lint passed (0 warnings), 21 test files / 337 tests passed,
  build passed. New: opening-position-key (11), opening-repertoire (20), opening-recognition (19),
  openings-ui (7), plus App test updates.
- Build: main chunk 584.54 kB (gzip 181.54 kB, Vite >500 kB warning), lichess classification
  chunk 660.71 kB (gzip 104.75 kB, loaded only when the Opening section first renders).
- Browser (in-app Chromium, dev and preview): library, detail, explorer (Fried Liver to the end,
  continuation click to 9.a3, Blackburne trap line), practice identification through a
  transposed PGN with backward navigation (left / transposed / ambiguous / not covered). Only
  localhost requests, no console errors, no horizontal overflow at 375 px and 1440 px.

### Phase 4 limitations

- The main bundle grew past Vite's 500 kB warning (repertoire data + engine checks are
  imported eagerly); code splitting is a Phase 9 task.
- Recorded engine checks are single-threaded depth 20 snapshots, not live analysis.
- Explorer notes are per move and variation; there is no per-position free text yet.
- Black repertoires are supported by the model (`trainingSide`) but untested; only White content
  exists.

## Phase 4 feedback round: UI, sounds, Arabic (2026-12-06)

User notes after Phase 4: too much text, more color, light animations, piece sounds, Arabic,
clearer variations, emojis on headings, easier navigation. Theme picker stays in Phase 8.

- **Declutter and color** (a922709): categories carry an emoji and a tone (`CategoryTone`,
  `components/openings/tones.ts`). Detail page: breadcrumbs, compact header with quick stats and
  an "Explore" button, variation cards (board thumbnail, defining moves, track chip, difficulty
  dots, colored edge), statistics and sources folded into `<details>`. Explorer: short header,
  collapsible description and variation tree, colored current-move card with callouts. Heading
  emojis are `aria-hidden`, so accessible names stay plain text.
- **Sounds and motion** (cfe34fb): `src/audio` holds the pure sound selection
  (`soundForMove`, `soundForTransition`: one ply forward plays that move's sound, one ply back
  or undo plays the move sound, jumps and imports are silent) and a Web Audio synthesizer.
  The sounds are original and generated in the browser, with no audio files. Chess.com sounds
  cannot be used (project rule and copyright). Lichess's standard set is listed as non-free in
  lila's COPYING.md. `useMoveSounds` runs in `ChessWorkspace`. The sidebar has an on/off toggle,
  persisted under its own key `cot.sound`. Animations are short fade/pop keyframes in
  `index.css`, with `prefers-reduced-motion` respected.
- **Arabic and RTL** (da5aa19, 74b4aaa):
  - **Locale and catalogs**: `src/i18n` has the locale store (`cot.locale`, default
    English) and typed catalogs. `messages.en.ts` defines the shape; `messages.ar.ts` implements
    it, with Arabic count forms and an Arabic message for every chess and engine error code.
    `useDocumentLocale` sets `<html lang dir>`.
  - **Content**: `collectContentStrings` (`src/openings/content-keys.ts`) lists every
    translatable opening text as flat keys (584 for the Italian Game). `useContent` /
    `contentText` look them up with an English fallback. `MoveNote.label` identifies notes.
    Arabic content lives in `data/italian-game/i18n/*.ar.ts`.
  - **Bidi**: `isolateLatin` wraps SAN and other Latin runs in Unicode isolates so move
    sequences keep their order inside Arabic text.
  - **Layout**: logical CSS (`border-e`, `ms-*`, `text-start`). The board stage, move list,
    move navigation and FEN/PGN fields stay left-to-right.
  - **Not translated**: the lichess classification names (a CC0 dataset of 3,865 English names)
    and technical engine details shown under the Arabic error text.

### Test results (real runs, 2026-12-06)

- `npm run check`: typecheck and lint passed, 23 files / 347 tests passed, build passed. The main
  chunk is 700.81 kB (214.38 kB gzip); Vite's 500 kB warning remains a Phase 9 item.
- `npm run validate:openings`: 3 files / 50 tests passed.
- New tests:
  - `move-sounds.test.ts` (3).
  - `i18n.test.ts` (7). It checks that the Arabic catalog matches the English shape, that error
    codes are mapped, the Arabic count forms, that content keys are covered exactly, that every
    entry is Arabic text, that every SAN move of the source survives in the translation, and the
    bidi isolation.
- Browser (dev server, in-app Chromium):
  - Sounds: playing e4, d5, exd5 created exactly the expected oscillators (move, move, capture).
  - Mute stops sounds, and `cot.ui` is unchanged.
  - Arabic: RTL layout at 1440×900 and 375×812, no horizontal overflow on library, detail and
    explorer. Measured glyph order of SAN inside Arabic line names was correct, there were no
    console errors, and all requests went to localhost.
- Not verified: the sounds' audio quality by ear (an automated browser cannot listen).

## Phase 5: Learn, Practice and move classification (2026-12-06)

Implemented autonomously on the user's instruction (no per-batch approval). Commits:
`0567d64` training domain layer, `95bb0e7` Learn / Practice UI, badges, /analysis move, plus docs.

### Architecture

- `src/training` (framework-free, no React):
  - `training.types.ts`: config, phases, attempts, positions, rounds, feedback, hints, state.
  - `training.state-machine.ts`: explicit transition table (idle → awaiting-move ⇄ feedback →
    opponent-thinking → round-complete → … → completed; paused; error).
  - `repertoire.validator.ts` (`TrainingGraph`, `validateAttempt`): the contextual verdicts.
  - `opponent.strategy.ts`, `hint.service.ts`, `feedback.service.ts`, `session-summary.service.ts`,
    `training.config.ts` (defaults, scope resolution, validation, URL parameters).
  - `training.session.ts` (`TrainingSession`): owns its own `ChessService`. It handles progression,
    validation, opponent replies on a cancellable timer, hints, attempts and completion.
    Session and attempt ids are stable; a generation counter drops stale timers.
  - `move-classification.*` and `engine-classifier.ts`: the two classification dimensions.
- `src/features/training`: React bridge (`useTrainingController`, `connectSession`), the training
  page (URL-driven configuration) and pure view helpers (`trainingView.ts`, tested).
- `src/components/training`: setup form, panel, Learn card, hints, feedback, classification
  details, statistics, summary, badge and board overlay. `src/themes/classification.ts` is the one
  registry for badge colors and icons.
- Routes:
  - `/learn` hosts Learn.
  - `/practice` hosts guided practice, drill and mistake review.
  - The free movement board moved to `/analysis`, unchanged; full analysis is still Phase 6.
- Rejected attempts never enter the timeline. A move is committed only when the repertoire
  accepts it (in Learn, an accepted alternative is committed only after "Follow this move").
- The opponent never needs Stockfish. Replies come from the repertoire through one of four
  strategies:
  - `fixed`: main line.
  - `random`: uncovered branches first.
  - `weighted`: project weights principal 3 / branch 2 / alternative 2 / trap 1. These are NOT
    popularity.
  - `weakness`: branches with this session's mistakes.
  Mixed and random sessions take a seed, so tests are reproducible.

### Repertoire verdicts (decide correctness)

| Verdict                    | Meaning                                                      | Correct? |
| -------------------------- | ------------------------------------------------------------ | -------- |
| `repertoire-primary`       | Primary move of the selected context                         | yes      |
| `repertoire-alternative`   | Accepted alternative of the context                          | yes      |
| `transposition`            | Reaches a supported position of the selection                | yes      |
| `book-outside-selection`   | Repertoire move of another variation, or a named lichess position | no (retry) |
| `known-mistake`            | Marked as a mistake for this side by the repertoire          | no       |
| `outside-repertoire`       | Legal, not prepared. Shown as "not a chess verdict"          | no (retry) |

### Engine classification (dimension B, never decides correctness)

Original project heuristics, not Chess.com's (stated in code, UI and here).

How the classifier works:
- `EngineMoveClassifier` runs on a lease of the single engine worker. No second worker is created,
  and free analysis pauses meanwhile.
- Baseline search: depth 14, MultiPV 3. Rejected attempts get a deeper search (depth 18).
- The played move is scored either from its own MultiPV line or from `go depth D searchmoves <uci>`
  at the same depth.
- Jobs are serialized. A baseline cache holds 64 entries. Background prefetch is low priority and
  is never shown.

Quality by centipawn loss (scores clamped to ±1000):

| Quality    | Loss (cp)                    |
| ---------- | ---------------------------- |
| best       | the engine's own root move   |
| excellent  | ≤ 10                         |
| good       | 11 to 50                     |
| inaccuracy | 51 to 100                    |
| mistake    | 101 to 200                   |
| blunder    | > 200                        |

Other rules:
- Saturation: when both scores are ≥ +400 or both are ≤ −400, the quality is capped at inaccuracy.
- Mates are never converted to centipawns. They follow separate rules: mate kept, missed,
  reversed, found, allowed, and still mated.
- The result is "unclassified" in these cases:
  - Depth below 10, or an incomplete search.
  - The played move scores more than 50 cp above the best move.
  - Engine error, timeout, or cancellation.
- The engine feedback switch "off" means no analysis at all ("unavailable").
- `great`, `brilliant` and `missed-win` exist as badge kinds but are never assigned in Phase 5.

**Badge policy** (`primaryBadge`), checked in this order; the first match wins:
1. Engine inaccuracy, mistake or blunder.
2. Known opening mistake.
3. Book move (any book verdict, including opponent book replies).
4. Other engine quality.
5. Pending.
6. Unclassified.

The board shows the badge of a rejected attempt that is still open (dashed outline). Otherwise it
shows the badge of the move that produced the displayed position (history cursor). Badges sit at the
top-right corner of the square in board percentages: they follow flips and resizes and take no
pointer events. The move history adds accessible labels such as "White move 18: Nf3 — Best move".

**No answer leakage**:
- Practice never renders the recommended move before a hint or reveal.
- The evaluation bar stays inactive in training.
- The engine best move of an unsolved position is hidden in the details ("stays hidden until you
  solve this position").

### Hints, statistics, storage

- Hint levels:
  1. Idea: authored threat, plan or note, else the variation themes (now translated).
  2. Piece, with castle / capture / check facts and motifs.
  3. From and to squares, marked on the board.
  4. Reveal.
- Drill: no hints (reveal stays and is recorded).
- Recall accuracy counts first-try correct positions without hints, divided by all positions. It
  is shown separately from completion (rounds that reached an endpoint) and from the engine
  quality counts. None of these is merged into a single score.
- Mistake review rebuilds positions from the recorded start FEN and UCI history (never from a
  mutated board).
- Finished practice and review sessions are stored in `localStorage` key `cot.training.results`
  as `{ version: 1, results }`: newest first, at most 20 results with up to 200 positions each.
  Corrupt or unknown data is ignored. Late classifications re-save the result. Phase 7 builds
  progress on this.

### Test results (real runs, 2026-12-06)

- `npm run check`: typecheck, lint (0 warnings), 27 test files with 446 tests, and build all PASSED.
  - New test files: `training.session.test.ts` (33), `move-classification.test.ts` (35),
    `training.summary.test.ts` (8), `training-ui.test.tsx` (20).
  - Updated: App and library tests.
- `npm run validate:openings`: 3 files, 50 tests PASSED. Opening data itself was not changed. Only
  the variation themes became translatable content: 39 Arabic entries in `i18n/themes.ar.ts`,
  enforced by the completeness test. `openings:verify-engine` was therefore not re-run.
- Build: the existing chunk-size warning (lichess dataset and main bundle above 500 kB) remains.

### Real browser results (in-app Chromium, existing dev server on :5173)

- Practice on the Giuoco Pianissimo with real Stockfish 19 (WASM, multithreaded):
  - 1.e4 was accepted and classified Best; the opponent replied 1...e5 from the repertoire.
  - 2.a3 was rejected as "book move outside the selection" and did not enter the timeline.
    Stockfish classified it "Good" (+0.18 → −0.08, loss 0.26, depth 18) while the best move
    stayed hidden.
  - The dashed badge sat at the top-right of a3, with a red attempt arrow. Measured badge
    positions were correct in both orientations.
- Hints 1 and 2 used authored text. End session showed real statistics with "Saved to this browser."
  and one stored result. Mistake review started; "Open in Analysis" loaded the PGN on `/analysis`,
  where free analysis ran again after the lease was released.
- Learn (Fried Liver scope) in Arabic, RTL: the recommended move, the explanation and the plan
  appeared, with a green teaching arrow.
- Library and detail pages: Learn / Practice / Drill buttons, group practice and mixed practice
  rendered.
- All network requests went to localhost; no console errors.
- Not verified in the browser: drag-and-drop specifically (moves were made by clicking), small
  phone widths for the training panel, and very long all-lines sessions end to end (covered by
  unit tests).

### Phase 5 limitations

- Only White can be trained (the Italian Game is authored for White). The side selector shows
  this instead of offering a non-functional choice.
- Engine classification is opening-oriented (depth 14/18). It is not a full-game review;
  `great` / `brilliant` / `missed-win` wait for Phase 6.
- Session history is stored but has no screen yet (Phase 7). The URL carries the configuration;
  a mistake review lives only in page state (it carries positions).

## Phase 6: Game Review, always-on Stockfish and variations (2026-12-06)

### Engine lifecycle (always on)
- One shared `EngineService` (one Stockfish worker) behind `EngineScheduler` (`src/engine/engine.scheduler.ts`).
  Clients: `classify` (priority 3, short searches of a just-played move), `live` (2, the position on screen),
  `review` (1, full-game analysis). One search at a time; a higher priority preempts and the lower request restarts
  from scratch; results reach only the owning client with its own search id (stale results are dropped).
  Preemption is covered by unit tests with a fake engine; in the browser the review (priority 1) ran while live
  analysis was idle, and variation moves were classified (priority 3) with live analysis (priority 2) after the review.
- `engineStore` has no enable/disable switch. It creates the engine on first use, auto-recovers with a bounded number
  of restarts (default 2, 1.5 s apart) and offers Retry. **Show Best Moves** (`showBestMoves`) is a presentation
  setting only: it hides arrows, candidate lines and best-move text; the engine, evaluation bar, classification and
  badges keep running. Learn defaults to showing, Practice (guided, drill, review) to hidden. If a best move is shown on
  a position the trainee still has to answer, the attempt is recorded as assisted recall (`markAssistedByEngine`).
- Settings page is Phase 8. The config shape has no engine-off preference.

### Routes
- `/analysis`: Game Review landing (import) and, once a game is open, the review itself (same route; an open review
  survives a refresh through `sessionStorage` + the IndexedDB cache). `/analysis/free`: the free analysis board
  (variations + badges on the moves you play). Practice/Learn "Open in Analysis" goes to `/analysis/free`.

### Game import (`src/games`)
- Chess.com: `https://api.chess.com/pub/player/{u}/games/archives` then monthly archives, newest first until 40 games.
  Lichess: `https://lichess.org/api/games/user/{u}` (NDJSON, `pgnInJson=true`, `max=40`).
  Both verified from the cross-origin-isolated page (CORS ok, no proxy, no auth, COOP/COEP unchanged). The Chess.com
  `accuracies` field is not used. Variants and unfinished games are skipped and counted. Errors (not found, rate
  limit with retry-after, network, invalid response) are typed. Paste PGN, PGN file (1 MB cap) and a bundled sample
  (Morphy's Opera Game, replayed and validated) feed the same pipeline. Last platform + username are remembered
  (`cot.review.source`). Avatars are generated locally (initials); no provider images are used.

### Review pipeline (`src/review`)
> Superseded on 2026-12-07 by algorithm v2 ("Game Review overhaul" section): pipeline, classification and
> accuracy below describe v1 and are kept for history.

- Every half-move is evaluated by the shared engine at depth 16, MultiPV 3 (`REVIEW_DEFAULTS`). Progress
  (`completed/total`, current ply and SAN, depth) is real engine progress; cancel keeps finished plies and Resume
  continues from them; engine failure surfaces a Retry. Results are cached in IndexedDB.
- Cache key: provider | gameId | contentHash | engineName | buildId | depth | multiPv | algorithmVersion
  (`CLASSIFICATION_ALGORITHM_VERSION`, bump on any rule change). Database `cot-reviews` v1 with `reviews` and
  `variations` stores; at most 50 reviews (oldest dropped); unreadable/corrupt records are discarded; if IndexedDB is
  unavailable a memory fallback is used. Reanalyze deletes the cached review and runs again. Explored variations of a
  game are saved separately (RAV PGN) and restored; the original game and its review are never modified by them.

### Classification (`review.classification.ts`, `sacrifice.ts`)
Phase 5 thresholds are reused (best/excellent/good/inaccuracy/mistake/blunder). Phase 6 layers, in priority order:
unclassified, blunder, brilliant, great, book, miss, then the base category.
- **Brilliant**: the mover invests >= 200 cp of material (static exchange plus quiescence), the move is the engine's
  top line, the best evaluation is <= +300 (not already won), the gap to the second line is >= 100 cp and the played move
  keeps >= -50. Deliberately conservative: sacrifices that lead to a forced mate score are not called brilliant
  (e.g. Qb8+ in the sample game is Great, not Brilliant).
- **Great**: an only move (gap to the second line >= 150 cp) in a position where the best score is >= -100.
- **Book**: the resulting position is a named opening position (lichess dataset) and the engine does not call it an
  inaccuracy or mistake.
- **Miss**: an inaccuracy/mistake right after an opponent error of >= 100 cp when the mover had an advantage >= 100,
  or a missed forced mate (never a blunder).
- Unclassified moves (no usable evidence) are counted and explained, never silently graded. A category the build
  cannot assign (Book when the opening dataset cannot load) is shown as "not evaluated", not 0.
- These rules are original, documented heuristics and are not Chess.com's. Brilliant/Great frequency on tactical
  games (the sample game has 7 Great moves for White) may differ from other sites.

### Accuracy (`review.metrics.ts`)
v = tanh(cp / 400) (forced mate = +/-1); loss L = max(0, v_best - v_played); move accuracy = 100 * exp(-L).
Player accuracy = mean over that player's moves, excluding forced (single legal move) and unclassified moves;
null ("n/a") with fewer than 3 usable moves or fewer than half of the moves evaluated. Not Chess.com's accuracy and not a win probability.

### Summary UI
Board with a vertical evaluation bar (stored review evaluations on original positions, live engine in variations),
opponent above and reviewed player below, coach notes assembled only from real data (swing, error counts; swings
into or out of a mate are skipped), compact graph, and the 4-column grid
`[name | reviewed count | one shared icon | opponent count]` (`TABLE_GRID`) shared by the headers, accuracy row and
the ten rows in the order Brilliant, Great, Book, Best, Excellent, Good, Inaccuracy, Mistake, Miss, Blunder.
Measured in the browser: header, accuracy and count cells share x positions; all 10 icons sit at the same x.
Counts are buttons (zero = disabled text). Click goes to the first match in game order, repeated clicks cycle with
wraparound, another player/category restarts at 1; the counter, Previous/Next and Clear stay in the panel.
Start Review is anchored at the bottom; the panel scrolls internally.

### Move review, graph, badges
Move card (category, reason, eval before/after, loss, best move and line when Show Best Moves is on), first/previous/
next/last, previous/next critical mistake (blunder/mistake/miss of the reviewed player), jump to a SAN, flip, Try Again
(returns to the position before the move, then any move you play becomes a variation), Return to Summary. The graph is
an SVG slider of the real evaluations on the bounded `whiteShare` scale with markers and click/arrow navigation;
variation evaluations are never drawn on it. Badges are stored against stable move-tree node ids (original moves:
from the review result; variation moves: `classification-tracker.ts`) and appear in the move list and on the board.

### Move tree and variations
`ChessService` keeps a tree (`n1...`, root `'root'`); `path`/records are derived from it. `setAllowBranching`
is on for Free Analysis, Review and exploration, off for training sessions (their NOT_LIVE rules are unchanged).
Playing the existing next move reuses the branch; a different move creates a variation (nested to any depth);
deletion asks for confirmation and never deletes the main line; Return to Main Line / Branch point in the list.
`VariationMoveList` shows nested collapsible variations with correct numbering (Black-first and custom FEN too).
PGN: own RAV parser (`pgn.rav.ts`) for import with variations and comments; export modes `selected-line`,
`main-line`, `with-variations`; falls back to chess.js for plain PGN.

### Learn / Practice exploration
The compass button pauses the session (`session.pause()` cancels the opponent timer and invalidates callbacks) and
opens a separate branching board seeded from the session line and current position (`createExplorationStore`).
Moves there are never passed to the session, so nothing is scored; Resume training reconnects the engine to the
session board and calls `session.resume()` (re-schedules a pending opponent reply). Verified in the browser: after
1.e4 e5 in Guided practice, exploring 2.d4 and resuming restored the same position, move list, feedback and round
counter. Showing best moves on the session's own position while exploring still counts as assisted.

### Real results (2026-12-06)
- `npm run check`: typecheck, eslint (0 warnings), 34 test files / 531 tests, production build all passed.
  `npm run validate:openings`: 50 tests passed.
- Real Chess.com (public archive of a real account, 40 games listed) and Lichess (40 games) fetches in the app, with win
  green / loss red rows, filters and the Latest marker.
- Real Stockfish 19 WASM multithreaded (2 threads, depth 16) reviewed the 33-half-move sample game in the in-app browser
  in roughly 2.5 minutes (pane partly hidden; this is a rough observation, not a benchmark). The result reloads
  instantly from IndexedDB after a page refresh.
- Variation `3...a6` in a review was classified by Stockfish and badged; Practice exploration restored the session.
- 375 px wide: no horizontal overflow on the landing page or the review.
- Unit tests use a fake analysis engine for plumbing only; they are not evidence of Stockfish behavior.

### Limitations
- Classification quality (Brilliant/Great/Miss) is heuristic and conservative; no comparison against another site was done.
- Only the moves of explored variations are saved. Their evaluations and badges are not persisted, so a restored variation shows badges only after its moves are played again in the current session.
- Playwright e2e is still deferred to Phase 9. Visual comparison with the reference screenshots was done by eye at 1024 and 1440 widths only.
- The review is limited to standard chess; Chess.com daily games use their own time control label.
- The Settings page, the engine thread/hash UI and theme picker remain Phase 8.

## Game Review overhaul: algorithm v2 (2026-12-07)

> The expected-points curve, the Great and Miss rules and the accuracy formula below were replaced on 2026-12-13 by
> algorithm v3 ("Ratings calibrated on Chess.com", end of this file). The pipeline is unchanged.

Goal: analytical correctness first. `CLASSIFICATION_ALGORITHM_VERSION = 2`; every v1 cached review is invalid and
re-analyzed. Sources were read on 2026-12-07, not recalled from memory:
- Chess.com classification bands: support.chess.com article 8572705. Chess.com accuracy (CAPS2): article 8708970.
  No formula is published, so Chess.com accuracy cannot be reproduced.
- Lichess: `lila modules/analyse/src/main/AccuracyPercent.scala`, `scalachess core/src/main/scala/eval.scala`
  (WinPercent), `scalalib lila/src/main/scala/Maths.scala` and `lila modules/tree/src/main/Analysis.scala` (public
  GitHub). lichess.org/page/accuracy returned 403 to the fetcher, so the source code was used instead.
- Stockfish docs: MultiPV > 1 weakens the best move; Threads and Hash guidance; UCI_Elo calibration.

### Audit findings (v1) and fixes
| v1 problem | v2 fix |
| --- | --- |
| Inflated accuracy: an arithmetic mean of `100·exp(−Δtanh(cp/400))` | Lichess method, validated against Lichess numbers (below) |
| Played move scored by a separate `searchmoves` search, so the same position got two scores and two depths. The eval graph, losses and next "before" disagreed | One evaluation per POSITION. A move's score is the evaluation of the position after it, so graph, losses and accuracy are one sequence (test: `evalAfter(k) == evalBefore(k+1)`) |
| Centipawn bands plus a "decisive position" cap; mates handled by separate transition rules | Expected Points bands on a win-probability curve; mates are EP 1/0 for classification |
| MultiPV 3 for every search, at depth 14 | MultiPV 1 scan at depth 16; MultiPV 2 only to measure Great gaps |
| Resumed plies lost mate information (`previousLoss = cpLoss`); 4-entry cache | Position cache per engine build (LRU, 4000 entries) kept for the store's lifetime. Retry and Resume only search missing positions; Reanalyze starts from an empty cache |
| Last (checkmate) position fell out of the classification cache | Terminal positions are scored from the rules and answered by `peek` (found by a test) |
| `engineStore.ensure()` created the engine without loading it. A review waited until live analysis happened to send a search, and hung up to 180 s otherwise | `ensure()` now calls `init()` (found in the browser benchmark) |
| Stale results | Each search waits for its own search id. `cancel()` bumps a generation. The cache key includes engine name and build; the review cache key adds `vd` (verify depth) and `vt` (verify time) |

### Pipeline (`review.pipeline.ts`, `review.analyzer.ts`)
1. **Scan**: every position once, MultiPV 1, depth 16 (deep mode 20). No time cap.
2. **Verify**: critical moves get both of their positions searched again at depth 20 (deep mode 24), each search
   capped at 3 s (deep mode 10 s), whichever comes first. The depth actually reached is stored in
   `ReviewedMove.depth`. Critical means a loss of at least 0.05 EP (inaccuracy or worse), a possible sacrifice
   (Brilliant candidate) or a possible Miss. A move is classified from two evaluations requested with the same
   settings.
3. **Great candidates**: the played move is the engine's best, outcome at stake. They get a MultiPV 2 screen at
   depth 12. Only if the gap there is at least 0.08 EP is it measured with MultiPV 2 at the verification depth; the
   verdict always uses that deep search.

Other pipeline details:
- Progress has `stage: 'scan' | 'verify'`. The ring gives the scan 80 % and verification 20 % (stage weights, not
  a timer), and the text says "Verifying critical moves at a higher depth: x of y".
- Full strength always: no review request carries `limitElo` (asserted in tests).
- Hardware-aware engine resources (engine-wide): threads = min(8, half the logical cores), so 6 on the 12-core dev
  machine; hash 128 MB.

### Classification (`review.classification.ts`, `win-probability.ts`)
Expected points come from the Lichess win curve: EP = 1 / (1 + e^(−0.00368208·cp)), with cp clamped to ±1000. This
is a documented, rating-independent approximation of Chess.com's unpublished, rating-dependent EP model. Loss bands
follow Chess.com:
- Best: the engine's move, or a move at least as good.
- Excellent: below 0.02.
- Good: below 0.05.
- Inaccuracy: below 0.10.
- Mistake: below 0.20.
- Blunder: 0.20 or more.

Mates are EP 1 or 0. Two mates for the same side, with the played one longer, count as Excellent.

Special categories need positive evidence. Priority: unclassified > book > brilliant > great > miss > band.
- **Book**: the position is in the dataset and the loss is below 0.10. A theory move the engine calls a mistake
  stays a mistake.
- **Brilliant**: all of the following hold:
  - at least 200 cp of material invested after the captures settle;
  - loss of at most 0.02;
  - mover EP after the move at least 0.45 and before it at most 0.90;
  - not book and not forced.
- **Great**: all of the following hold:
  - the played move is the engine's move;
  - the MultiPV 2 second move loses at least 0.15 EP;
  - the second move leaves the mover at most 0.80 EP, and the best move keeps at least 0.30;
  - not book, not forced, not an obvious recapture.
- **Miss**: either
  - the opponent's previous move lost at least 0.10 EP, this move loses at least 0.10, and the mover ends no worse
    than before the opponent's mistake (−0.05 tolerance); or
  - a forced mate was missed, the move loses at least 0.05, and the mover stays at least 0.50 EP.
- The analysis-board tracker (`classification-tracker.ts`) uses the same rules on its MultiPV 3 evidence.

### Accuracy (`review.accuracy.ts`)
A faithful port of Lichess's method:
- Per move: 103.1668100711649·e^(−0.04354415386753951·Δwin%) − 3.166924740191411, plus a +1 bonus, clamped to 0–100.
- Per player: the mean of a volatility-weighted mean and a harmonic mean. The weights are the population standard
  deviations of win% windows of size clamp(⌊(n−1)/10⌋, 2, 8), with the first window padded, each weight clamped to
  0.5–12. In the harmonic mean, values are floored at 1.
- The evaluation sequence starts with the position before the first move.
- Shown as n/a with fewer than 3 evaluated moves, or fewer than half of a player's moves.
- Per-move accuracy is stored on `ReviewedMove.accuracy`.

### Validation and benchmark (real data, 2026-12-07)
Formula fidelity:
- Input: Lichess's own per-ply evaluations for 150 public analysed games, downloaded through the public API
  (`/api/games/user/{DrNykterstein, penguingm1, Zhigalko_Sergei}?analysed=true&evals=true&accuracy=true`).
- Result: 288 of 290 player accuracies match Lichess exactly after rounding, and all 290 are within 1 point.
- The two ±1 cases: one game ends in mate, where Lichess's handling of the "mate 0" final score is not visible in
  the API; the other is a rounding edge.
- Regression fixture: 12 of these games, in `src/tests/fixtures/lichess-accuracy.json` (`review.accuracy.test.ts`).

Full pipeline in the browser:
- Setup: real Stockfish 19 WASM multithreaded (6 threads, 128 MB) on 8 of those public games, run through the real
  review store.
- Lichess's numbers come from its own server analysis, so engine, depth and node budget differ.

| Game | Plies | Ours W / B | Lichess W / B | Our inacc/mist/blund/miss (W · B) | Lichess inacc/mist/blund (W · B) | Time (scan) |
| --- | --- | --- | --- | --- | --- | --- |
| L07dBpjM | 80 | 89.2 / 97.2 | 90 / 98 | 0/0/1/0 · 0/0/0/0 | 2/0/1 · 0/0/0 | 46 s (29 s) |
| 6p6wZYne | 31 | 97.2 / 62.6 | 97 / 61 | 0/0/0/0 · 0/0/1/0 | 0/0/0 · 0/1/1 | 40 s (25 s) |
| ISM7VlxD | 48 | 75.2 / 92.4 | 75 / 92 | 0/1/1/0 · 0/0/0/1 | 1/0/2 · 0/0/1 | 140 s (97 s) |
| jVopdEdo | 41 | 94.4 / 79.3 | 96 / 79 | 2/0/0/0 · 1/1/1/0 | 1/0/0 · 2/1/1 | 75 s (41 s) |
| HqjDTU4A | 91 | 82.3 / 79.4 | 84 / 79 | 2/1/2/1 · 2/0/2/1 | 2/1/3 · 9/0/3 | 317 s* (197 s) |
| iVshKPMF | 34 | 68.9 / 95.4 | 68 / 95 | 2/0/1/0 · 1/0/0/0 | 1/1/1 · 1/0/0 | 87 s (60 s) |
| J3C5rR4Z | 36 | 60.2 / 99.1 | 62 / 98 | 0/0/1/0 · 0/0/0/0 | 0/0/1 · 0/0/0 | 66 s (47 s) |
| xKWdG1d1 | 89 | 86.3 / 81.1 | 90 / 84 | 1/2/1/1 · 4/1/2/2 | 4/1/1 · 7/2/2 | 264 s* (182 s) |

- Accuracy against Lichess over the 16 player scores:
  - mean absolute difference 1.2 points, maximum 3.7 (xKWdG1d1, a long endgame);
  - mean signed difference −0.5;
  - 14 of 16 within 2 points.

  The v1 formula put almost every player in the 90s; v2 spans 60–99 like Lichess. Run-to-run variation from
  multithreaded search was about ±1–2 points in earlier runs of the same games.
- Error counts: ours total 40 and Lichess 54; blunders are 13 for us and 17 for Lichess. The bands differ by
  design: ours are Chess.com's EP bands, and Miss replaces some mistakes and blunders. The trend matches: the same
  player is the one making the errors in every game.
- Time:
  - 40–320 s per game; the scan takes 0.4–2.2 s per position at depth 16, slowest in sharp middlegames and
    endgames with promotion races.
  - `*` the Browser pane was hidden for part of the run, so timers were throttled.
  - Before the 3 s verification cap and the thread change, the first game took 96 s, versus 46 s after. One
    uncapped depth-22 verification of a tactical position took about 30 s on 4 threads.
- Classification sanity check, from this run: a king move was called Brilliant, and three king escapes from check
  were called Great. Both rules were tightened afterwards (no king-move Brilliant, no Great while in check), with
  regression tests. The accuracy column does not depend on them; the run was not repeated after the change.


Not benchmarked: Chess.com. Its Game Review numbers need a Chess.com account and are not available through a public
API, and CAPS2 is not published. Calibration against Chess.com is possible only if the user provides Chess.com
reviews (accuracy and counts) for specific games.

### Tests
- `review.accuracy.test.ts`: win%, per-move formula, scalalib statistics, and 12 Lichess games reproduced exactly.
- `review.test.ts`:
  - EP band edges;
  - decided positions;
  - mates (missed, allowed, saturated);
  - Book, Brilliant, Great and Miss criteria and counter-examples;
  - one search per position;
  - eval-sequence consistency;
  - no `limitElo`;
  - verification depth;
  - cancellation;
  - a retry from the cache searching exactly the missing positions.
- `review.store.test.ts`: store flows, with Reanalyze bypassing both caches.

## Phase 6 / 7 prerequisites (historical)

- Analysis (Phase 6):
  - Reuse `classifyEngineMove` / `EngineMoveClassifier` for game review. Any new badge kind needs
    a `CLASSIFICATION_BADGES` entry plus en/ar labels.
  - `/analysis` already hosts the free board (`AnalysisPage`).
  - Take an engine lease (`engineStore.lease`) for any non-interactive engine work.
- Progress (Phase 7):
  - Read `loadSessionResults()` (versioned).
  - `PositionRecord.outcome` and `reviewItemsFromResult` give the spaced-repetition input.

## Installed versions (`npm ls --depth=0`, 2026-12-06)

Added later: three 0.187.0 and @types/three (background), @supabase/supabase-js 2.119.2 (Phase 7.5),
@electric-sql/pglite 0.6.0 (database tests). Nothing was upgraded.

```
@eslint/js@9.39.5            @playwright/test@1.65.2      @tailwindcss/vite@4.3.5
@testing-library/dom@10.4.2  @testing-library/jest-dom@8.0.0
@testing-library/react@16.3.3                             @types/node@26.6.11
@types/react-dom@19.3.0      @types/react@19.3.3          @vitejs/plugin-react@6.3.1
chess.js@1.4.0               eslint-plugin-react-hooks@7.1.1
eslint-plugin-react-refresh@0.5.8                         eslint@9.39.5
globals@17.15.0              jsdom@31.0.1                 lucide-react@1.88.0
react-chessboard@5.12.4      react-dom@19.3.1             react-router-dom@7.18.7
react@19.3.1                 tailwindcss@4.3.5            typescript-eslint@8.74.0
typescript@6.0.3             vite@8.4.1                   vitest@5.1.2
zustand@5.1.0
```

No dependency was added or changed during Phases 2, 4 and 5. Phase 3 added one runtime dependency:
`stockfish@19.0.1` (engine binaries, copied to `public/engine/stockfish/` by `scripts/prepare-engine.mjs`).

## Play vs Computer (post-Phase 6 addition, route `/play`)

- Files: `src/play/play.levels.ts` (levels + pure `pickMove`), `src/play/play.store.ts` (game flow, singleton `playStore`),
  `src/components/play/{PlaySetup,PlayPanel}.tsx`, `src/features/play/PlayPage.tsx`, `src/i18n/play.{en,ar}.ts`, `src/tests/play.test.ts`.
- Hybrid levels (user decision 2026-12-07):
  - Beginner (depth 1, softmax over 5 candidates) and Casual (depth 4, over 4): APPROXIMATE difficulty targets ≈ 400–600 and
    ≈ 800–1000, not measured; the UI marks them with ≈ and a tooltip.
  - Club player and Strong: Stockfish's own `UCI_LimitStrength` + `UCI_Elo` 1400 / 2000 (calibrated by the Stockfish team),
    movetime 1.5 s; the move played is the engine's `bestmove`, not PV line 1 (with the limit on, Stockfish picks a weaker move itself).
  - Maximum: unrestricted, 2.5 s.
  - The limit is per search (`SearchRequest.limitElo`): EngineService sets it before the opponent's `go` and switches it off again
    before any search without it, so the coach, review and analysis always run at full strength. Verified with the real engine in the
    browser (opponent `UCI_Elo 1400` + `go movetime 1500`, then `UCI_LimitStrength false` before the coach's `go depth 16`).
- Setup UI: each level has its own colour and glyph (sprout / lightning / shield / flame / flexed biceps, Lucide) and a rating pill;
  the Coach toggle is a pink brain that springs, pulses and glows when switched on. Colours come from `--lvl` / `--coach` in index.css
  with light-theme variants; animations are covered by the global prefers-reduced-motion rule.
- The opponent search uses a scheduler client with priority `classify + 1`, so it preempts live analysis and classification.
- Linear game (no variations). The board is interactive only on the user's turn; stale engine results are dropped via a game id.
- Take back (user move + reply), resign (with confirmation), play again, new game. Game over by checkmate, stalemate or draw rules.
- Coach (optional, off by default): evaluation bar, badges on the user's moves, Show Best Moves. Off = plain game, no live analysis.
- "Review this game" exports a PGN with real headers (White/Black = "You" / "Stockfish (level)", no invented ratings) and opens it in Game Review.
- Not covered: Playwright e2e, clocks/time controls, saving finished games, resuming after a page reload.
- Roadmap only (not implemented): Play vs Human, see PROJECT_PLAN.md "Future roadmap".

## UI/UX refinement round (post-Phase 6, 2026-12-07)

- Home: the Phase 1 browser diagnostic is gone. A hero with an animated board (the Italian Game
  principal line from the repertoire), then real data only: streak, sessions, positions, recall
  accuracy, training time (from `cot.training.results`, newest 20 sessions, labelled as such) and the
  count of stored reviews (IndexedDB). Recent sessions link to "train again" with the same opening,
  scope and mode. Without data an empty state is shown, never zeros. The capability checks only appear
  as a warning when one fails. Pure numbers: `src/features/home/homeStats.ts` (tests: homeStats.test.ts).
- `src/components/openings/LinePlayback.tsx`: non-interactive board that plays a validated repertoire
  line, highlights the last move, pauses at the end, loops; final position only under reduced motion;
  pauses while the tab is hidden. Used by Home, the Learn/Practice setup (side preview of the line the
  session starts with: lesson line or the scope's principal line) and the library cards (on hover/focus).
- Opening Library: horizontal card (board, chips for moves/ECO/side, difficulty, icon stats, variation
  families, Explore + Learn/Practice/Mixed actions).
- ChessWorkspace: on wide screens the board stage is capped at the height-limited board width
  (container query `100cqh`), so the panel sits next to the board and the pair is centred. The cap only
  depends on the height, so there is no resize feedback loop.
- Analysis landing: the games list has the full content width and, on wide screens, separate columns
  (result, players, ending, time control, date).
- Motion: `.page-enter` (route change), `.stagger` (children rise in turn), `.lift` (card hover); all
  end on `transform: none` and are collapsed by the global prefers-reduced-motion rule.
- Not done here (Phase 8): theme customisation.

## Animated chess background (post-Phase 6 UI addition, 2026-12-07)

- `src/components/layout/ChessBackdrop.tsx` sits behind the page content (inside `AppLayout`, not
  under the sidebar). It loads `src/backdrop/backdrop.scene.ts` (three.js 0.187, MIT) with a dynamic
  import during an idle moment, so three.js is a separate chunk and never delays first paint or
  the engine.
- Models: "A Beautiful Game" (ASWF / MaterialX, glTF by Ed Mackey, CC BY 4.0), reduced to geometry
  only (one mesh per piece type, ~25% triangles, quantized, 1.3 MB) in
  `public/backdrop/chess-pieces.glb`; attribution and changes in `public/backdrop/LICENSE.txt` and
  THIRD_PARTY_NOTICES.md. Materials are our own MeshPhysicalMaterial presets: dark theme obsidian,
  chrome, emerald glass, brass; light theme porcelain, chrome, emerald glass, obsidian.
- Lighting: RoomEnvironment reflections, warm key, emerald rim, indigo fill, exponential fog for
  depth; per-theme exposure and intensities (`LOOKS` in backdrop.scene.ts). Dust motes and
  collision sparks are point sprites. The camera leans slightly towards the pointer (parallax).
- Physics (`src/backdrop/backdrop.physics.ts`, framework-free, tests in
  `src/tests/backdrop.physics.test.ts`): zero-gravity drift, quaternion tumbling, slightly
  inelastic sphere collisions, x/y wrap, depth bounce. 6 to 14 pieces depending on screen area.
- Depth refinement: the piece volume sits 13 to 30 units from the camera (small, far pieces),
  denser fog (0.03), a 0.7px CSS blur on the canvas and a `.backdrop-haze` gradient over it keep
  the pieces as background. Drift is slower (0.07 to 0.18 units/s); every 6 to 20 s each piece
  eases into a new gentle tumble (25% chance of a stronger one), so poses never freeze.
- Starfield: two unfogged point sheets behind the pieces (fixed 2 px and 3 px, solid-core texture
  without mipmaps, because attenuated or mipmapped dots vanish at that size), twinkling in
  opposite phase; pale blue on dark, slate on light.
- Performance guards: 60 fps cap, 24 fps while the engine status is `analyzing`, paused while the
  tab is hidden, DPR capped at 1, low-power GPU preference, no transmission pass or shadows.
  `prefers-reduced-motion`: one static frame. Without WebGL only the CSS light pools remain.
- Toggle: command palette (Ctrl+K) "Toggle animated background", stored under `cot.backdrop`.
- Not measured: real GPU frame time (the in-app browser pane throttles hidden tabs).

## Mobile responsive round (post-Phase 6, 2026-12-07)

Desktop (md and up) is unchanged. Below 768px:

- **Navigation**: the permanent sidebar is hidden (`hidden md:flex`). `src/components/layout/MobileNav.tsx`
  shows a 48px top bar (hamburger, logo, current section title, search) and a navigation drawer.
  The drawer slides in from the inline start (left in LTR, right in RTL), uses the same `NAV_GROUPS`
  as the sidebar (`src/app/navigation.ts`) and holds the language, theme and sound tools. It closes on
  navigation, Escape and a tap on the backdrop. Focus moves to the active link, Tab is trapped inside
  the drawer, and focus returns to the menu button on close. When closed it is `inert` and `aria-hidden`.
  The hamburger-to-X morph and the drawer slide are CSS (`.hamburger`, `.drawer` in index.css), and
  reduced motion turns them off.
- **Board first**: `ChessWorkspace` uses `px-1 py-2` on phones (`useMediaQuery(PHONE_QUERY)`, below
  640px) and a 4px gap. When there is no engine, the inactive evaluation bar placeholder is dropped,
  so a 375px screen gives the board about 341px (or about 345px without an engine). `main` is
  `overflow-x-hidden`. Measured at 375px: no horizontal overflow on any route.
- **Move history scroll**: `VariationMoveList` no longer calls `scrollIntoView`, which also scrolled
  `main` and made the page jump to the history. `scrollIntoContainer` (`src/utils/scroll.ts`) scrolls
  only the list. `MoveHistory` already did this. Verified at 375px in Game Review: 32 next-move steps
  left `main.scrollTop` at 0, the list scrolled, and the current move stayed visible.
- **Touch navigation**: `BoardNavBar` puts 44px buttons (first, previous, next, last, flip) directly
  below the board through the new `ChessWorkspace` prop `mobileControls`, which is visible only below lg.
  Game Review uses `ReviewNavBar` (adds the previous and next critical move buttons, with their notice)
  in the moves view. Free analysis uses `BoardNavBar`. Below lg, the duplicate panel rows are hidden
  (`WorkspaceControls navBelowLg={false}`, and the `max-lg:hidden` nav buttons in ReviewMoves). The
  show-best-moves toggle, undo, redo and the other commands stay in the panel.
- Tests: `src/tests/mobile-nav.test.tsx` (drawer open/close, focus, Escape, close on navigation;
  BoardNavBar actions and disabled states; scrollIntoContainer).

## Opening Library cards: compact vertical layout (2026-12-08)

- `OpeningLibraryPage`: each opening is a vertical card. The board preview sits on top (it plays the
  main line on hover or focus, at the same size, so the card does not jump). Below it: name, starting
  moves, a description clamped to two lines, variation/line/trap counts, and a 2×2 grid of actions
  (Explore, Learn, Practice, Mixed practice). The ECO range, repertoire side, difficulty dots and
  variation-family chips were removed from the card. They are still on the opening detail page.
- Grid: `repeat(auto-fill, minmax(min(100%, 17rem), 1fr))`, so new openings add cards and the column
  count follows the width (1 on phones, 3 at 1366px). Measured: no truncated label in English or
  Arabic at 375px or 1366px, and no horizontal overflow.
- RTL isolation: `BoardPreview` and `LinePlayback` are always `dir="ltr"`. Before this, react-chessboard's
  CSS grid followed the page direction in Arabic. Both take `showNotation` (small coordinates,
  `notation.style.ts`); `BoardPreview` also takes `orientation`. The starting moves are a
  `<bdi dir="ltr">` inside a line that keeps the card's alignment. Verified in Arabic: files read a→h
  from left to right, and the White king is on e1, both static and during playback.

## Opening Details page: minimal card layout (2026-12-08)

`OpeningDetailPage` is now a clean card page. An earlier same-day version had a visual variation tree
(branch lines, mini boards); it was removed at the user's request (`VariationMap.tsx` deleted). All
repertoire data and actions are kept.

- **Hero**: a large board (coordinates, training-side orientation; it opens the explorer), name,
  starting moves (`<bdi dir="ltr">`), the training-side chip, stat tiles and Explore / Learn /
  Mixed practice.
- **Collapsible sections** (`src/components/ui/Collapsible.tsx`): "About this opening" (description,
  goals, key ideas), "All statistics" (with the ECO range) and "Sources and verification". All start
  closed. Height animates via grid rows (`.collapse-body`), and the closed body is `inert`.
- **Category tabs**: All plus one compact pill per category (short labels in
  `m.detail.categoryTabs`: Fundamentals, Positional, Classical, Aggressive, Gambits, Other replies),
  each with its count. They use `aria-pressed`, and the selection is kept in `?category=`. On phones
  the pills scroll sideways. With a category selected, a "Practice <category>" button starts that
  group's practice (the earlier per-category action).
- **Cards** (`VariationCard.tsx`): the same card everywhere. Board preview (coordinates, LTR), name
  (two lines at most), starting moves (LTR), Learn and Practice, and a "N sub-variations" toggle when
  there are children. Buttons sit in one bottom block, so they line up across a row. Removed from
  cards: ECO, track, difficulty, line counts, category color bars, connecting lines. Drill stays
  available from the Practice setup.
- **Nesting**: only top-level cards are shown at first (`topLevelFor`: root variations for All; for
  a category, its variations whose ancestors are outside that category). Opening a parent inserts a
  full-width tinted panel with its children right after it, and this nests (Two Knights → Knight
  Attack → Fried Liver).
- **Grid**: 2 columns on phones, then `repeat(auto-fill, minmax(12.5rem, 1fr))` (4 per row at 1366px).
- **Mobile drawer fix found here**: loading or switching to Arabic made the closed drawer slide across
  the screen while it moved from the left side to the right. The closed drawer is now
  `visibility: hidden` after its slide-out, and its overlay clips overflow.
- Verified: Arabic with the light theme at 375px (files a→h, no overflow, no truncated label) and
  English with the dark theme at 1366px. Tests: tabs, About, nested reveal, filter and group practice,
  every variation reachable with LTR board and Learn/Practice, `topLevelFor`.

## Analysis landing page polish (2026-12-08)

`GameImportPage` (landing only; the review workflow is unchanged):

- Header: the icon is in a tinted tile next to the title, and the subtitle is shorter and lighter. The
  page is narrower (`max-w-6xl`) with more spacing.
- Import form: rounded-2xl card with uppercase field labels. The platform switch is a `Segmented`
  control (radio group, raised active pill). The username field has a leading search icon and an
  accent focus ring. Get games / Cancel keep the same behavior.
- Source buttons (Paste PGN, Import file, Sample game) have tinted icon tiles and the `lift` hover.
- Recent games: a contained `max-w-4xl` card. The header holds the title, the skipped note, the result
  filter (the same `Segmented`, `aria-pressed`) and a styled time-control select (no native arrow,
  chevron icon). Rows: a tinted result pill, a 36px avatar, the players on a 15px line with ratings in
  a lighter weight, and a second line with category, time control (LTR) and end reason (hidden on
  phones). Date and Review sit in end columns from sm up. The "Latest" badge and its strings were
  removed (`latestGame()` stays in the service, which has its own tests).
- Verified at 1366px in dark and light (40 games from a public Lichess account; filters work) and at
  375px in Arabic (no overflow, no truncated control).

## Analysis page: Game Review Dashboard (2026-12-08)

- **Recent games** sit in a centered column (`max-w-[60rem]`, about 960px). Each game is its own tall row card (`src/components/review/GameRowCard.tsx`) with:
  - a result accent on the inline-start edge (green for a win, red for a loss, grey for a draw);
  - a time-control icon tile;
  - both players on separate lines (colour swatch, avatar, name, rating chip);
  - the time control, date and platform (desktop), or a compact meta line (phones);
  - the result badge from the searched player's side (raw `1-0` style result when that player is not in the game).
  The order is unchanged: provider order, newest first. The "Latest" badge stays removed.
- **Time-control filter**: `src/components/ui/Dropdown.tsx` is a themed single-select dropdown that replaces the native `<select>`.
  - Accessibility: the WAI-ARIA select-only combobox pattern, with a button (`aria-haspopup="listbox"`, `aria-expanded`) and a listbox (`aria-activedescendant`, `aria-selected`).
  - Keyboard: Arrow keys, Home and End move; Enter or Space selects; Escape or Tab closes; typing a letter jumps to a matching option.
  - Mouse: a click outside closes it.
  - Focus returns to the button after a choice.
  - The entrance is a 160ms animation (`.dropdown-pop`), and the list scrolls only itself.
  - Icons and tints come from `src/components/review/time-control.ts` (`TIME_CONTROL_STYLE`, `CATEGORY_ORDER`, fastest first).
- **Saved-review indicator**: `ReviewStorage.listReviewed()` (IndexedDB `getAll` on at most `MAX_REVIEWS` records, plus the memory storage) and `summarizeReviewed()` return the newest valid review per game key.
  - The review store keeps this in `reviewed` and refreshes it with `refreshReviewed()` every time the landing mounts, for example after closing a review.
  - A card with a saved review shows a check chip with the searched player's saved accuracy, coloured with the same thresholds as the summary ring. When the searched player is not in the game, the chip reads "Reviewed".
  - The full text, including both accuracies when relevant, is the button's `aria-describedby` description.
  - Corrupted or obsolete records are skipped. No schema change (`DB_VERSION` is still 1).
- **Avatars**: neither game-list API returns avatars. Lichess has no avatar API, and Chess.com avatars would need one profile request per player plus images from its CDN. That CDN is excluded by the asset rules and blocked by COEP. Cards therefore keep the local initials avatar.
- **Platform marks**: original and generic (a Lucide chess glyph plus the platform name), not the platforms' logos.
- **Tests**: `src/tests/game-list.test.tsx` covers dropdown keyboard, mouse and focus behaviour; card content, outcome and the cached accuracy with its accessible description; and `summarizeReviewed` with memory storage.
- **Results**: `npm run check` passed (42 files, 605 tests, build OK).
- **Browser check**: verified with a real Lichess account (public test account) at 800px in English with the dark theme, and at 375px in Arabic with the light theme. A real review saved 98.2% and showed on its card after "Back to games". The dropdown keyboard selection worked, and there was no horizontal overflow.

## Analysis page: layout and spatial composition (2026-12-08)

No component was redesigned. Only the layout changed.

- **One container**:
  - The hero and the recent games share one centered container: `max-w-[68rem]`, `px-4 sm:px-6 lg:px-8`.
  - Both blocks have the same inline edges, measured identical in LTR and RTL.
  - Vertical rhythm: a 40px gap below lg and 48px from lg up. The games section starts with a hairline divider.
- **Hero grid**:
  - From lg, `grid-cols-[minmax(0,65fr)_minmax(0,35fr)]` with a 40px gap, measured 640 / 344px at 1366px wide.
  - Both columns are vertically centered, so the board no longer leaves empty space under itself.
  - Below lg it is a single column, and the board stays hidden as before.
  - The sticky aside and its fixed widths are gone. The free-analysis link no longer has an inline offset.
- **Recent games**: the 60rem inner column is removed, so the list aligns with the hero edges.
- **Game card columns**: the card is now a CSS grid with fixed columns, so every card lines up whatever the name length or review status.
  - md and up: `2.75rem | players 1.6fr | info minmax(9rem,1fr) | result 5.5rem | review 5.5rem | chevron`.
    - The review cell is kept empty when no review is saved.
    - The result and review cells use `md:contents` on a wrapper that stacks them below md.
  - sm: `tile | players | result stack | chevron`.
  - Phones: `players | result stack | chevron`.
  - Fixed widths: the result badge and the review chip are both 4.75rem.
  - The info column is start-aligned.
  - Rating chips are pinned to the end of the players column, so they form one column.
  - Arabic "Reviewed" is shortened to «مُراجَعة» so it fits the chip.
- **Verified in the browser**:
  - Measured at 1366, 768 and 375px: the badge x position and the rating chip x position were identical across reviewed and unreviewed cards.
  - No horizontal overflow at any of these widths.
  - Arabic with the light theme, and English with the dark theme.
- **Results**: `npm run check` passed (42 files, 605 tests, build OK).

## Recent games: expressive result badges (2026-12-08)

- `ResultBadge` in `GameRowCard.tsx` shows the result from the searched player's side.
  - Each badge is a Lucide icon plus a short label:
    - Victory: Trophy, green;
    - Defeat: Frown, red;
    - Draw: Handshake, neutral grey.
  - These are the same icons as the Play result card.
  - Arabic labels: «انتصار» / «هزيمة» / «تعادل».
  - Games where the searched player did not play keep the plain score, such as `0-1`, in a neutral pill.
- **Style**:
  - A soft diagonal gradient of the result colour (24% to 9%) with a 38% hairline ring.
  - The text colour is mixed 78% result colour with the foreground, so contrast holds in both themes.
  - Sentence-case 12px semibold labels, not uppercase.
- **Size and alignment**:
  - Fixed width: 5.5rem on phones and 6.25rem from sm.
  - The result column is 5.75rem on phones and 6.75rem from sm.
  - Measured at 375px: all 40 badges at one x, no truncated labels in English or Arabic, no horizontal overflow.
- **Accessibility**:
  - The icon is `aria-hidden`.
  - The badge text is now part of the card button's accessible description (`aria-describedby` = result plus saved review), so screen readers announce the result.
- **Tests**: game-list tests cover the Victory and Defeat labels, the hidden icon, and the description text.
- **Results**: `npm run check` passed (42 files, 606 tests, build OK).

## Recent games: rating readability (2026-12-08)

- **Ratings**:
  - Each rating now sits directly after its player's name, at a fixed 6px gap. Name and rating share one flex unit; the name truncates and the rating never does.
  - This replaces the earlier end-pinned rating column.
  - Style: 13px semibold tabular figures (was 11px) in a 20px chip, `bg-fg/[0.07]` with a hairline ring.
  - Text is full foreground for the searched player and 80% foreground for the opponent (was the muted colour).
- **Layout switch** (found while verifying): at an 800px viewport the card is only about 670px wide, and the six-column layout left about 150px for names.
  - The full column layout now switches on the card's own width through a container query (`@container` on the list, `@[52rem]:` in the card) instead of the md viewport breakpoint.
  - Narrower cards use the stacked layout: meta line under the players, result and review stacked.
- **Verified**:
  - 6px name-to-rating gap in every row at 375px (LTR) and at 800px (RTL).
  - 800px, Arabic, light theme: 0 of 80 names truncated.
  - 1366px, English, dark theme: columns 44 / 400 / 250 / 108 / 88 / 16px, no truncation, badges at one x.
  - No horizontal overflow at any width.
- **Tests**: a game-list test checks that each rating directly follows its name.
- **Results**: `npm run check` passed (42 files, 606 tests, build OK).

## One-time startup splash (2026-12-08)

- `src/components/layout/StartupSplash.tsx` is mounted in `main.tsx` next to `<App />`, outside the routes, so navigation never remounts it.
- **Once per browser**:
  - `src/utils/splash.ts` keeps the localStorage flag `cot.splash.seen`.
  - The initializer only reads the flag (safe under the StrictMode double call); the effect writes it.
  - If storage is unavailable or throws, the splash is not shown.
  - Reloads, new tabs, tab switches and route changes do not show it again.
- **Timeline** (`SPLASH_TIMING` plus the `.splash-*` keyframes in index.css):
  - 0–0.8s: the nine squares of a 3x3 green-and-white board pop in (`board-dark` / `board-light`), and the site emblem lands on the centre square (`Logo`, 7rem).
  - 0.85s: the emblem's rook, first drawn white, turns red (`#e5484d`); its details turn dark red.
  - 1.35s: angry slanted eyes open (white lids slanting down to the centre, small pupils, heavy brows) with a short jolt.
  - 2.3s: the splash fades and scales up (500ms) into the app, then unmounts at 2.8s.
- **Skipping and reduced motion**:
  - A click or any key skips straight to the exit.
  - With reduced motion, the global rule collapses the steps: the fierce emblem shows at once and fades after 0.7s.
- **Logo**: `Logo` gained optional `rookClassName`, `detailClassName` and `children`. Its default rendering is unchanged.
- **Accessibility**: the splash is decorative (`aria-hidden`); the app underneath stays readable. The board and emblem are `dir="ltr"`, and the app name is localized.
- **Tests**: `src/tests/splash.test.tsx` covers the flag logic, including blocked storage; one play then removal; no replay on a second mount; and skipping with a key or a click.
- **Verified in the browser**:
  - The frames at 0.3s, 1.0s and 2.0s were captured by pausing the CSS animations.
  - A first load shows the splash and sets the flag. Later reloads and internal navigation do not mount it (checked with a MutationObserver).
- **Note for Phase 9 e2e**: a fresh Playwright context counts as a first visit. Set `cot.splash.seen` in the storage state, or wait about 2.8s, before interacting.
- **Results**: `npm run check` passed (43 files, 609 tests, build OK).

### Splash redesign: "dark chess character awakening" (2026-12-08)

Replaces the timeline above. The flag logic, the mounting point and the skip behaviour are unchanged.

- **Composition**:
  - A 3x3 board in the given palette (green `#779556`, cream `#EBECD0`) with slightly rounded corners.
  - The rook stands directly on the centre square. It uses the new `RookGlyph` from `Logo.tsx`: the logo's rook silhouette alone, with no tile and no inner details.
  - The rook is solid black (`#090909`) at first. The title sits underneath.
  - `Logo` itself is back to its original API and rendering; the earlier class hooks are removed.
- **Timeline** (`SPLASH_TIMING` exit at 2.0s, removal at 2.45s):
  - 0–0.45s: the squares and the calm rook appear.
  - 0.75–1.0s: anticipation squash.
  - 1.0s: the rook turns `#EF2020` (300ms) and springs to 118% with overshoot. At the same moment:
    - a red drop-shadow glow and a radial atmospheric glow;
    - a one-shot shadow pulse ring;
    - 7 tiny embers that fly out and fade;
    - a red light spill that reddens the centre and briefly darkens the outer squares (settles at 55%);
    - a 2px board impact.
  - 1.3s: two solid black, narrow, angular eyes slanting down towards the centre snap open (scaleY). No whites, pupils or brows.
  - Hold, then a 450ms exit (scale to 1.08 plus fade).
- **Themes**: dark uses a near-black radial background; light uses a soft off-white one.
- **Performance and reduced motion**:
  - Only transform, opacity and fill are animated, plus one drop-shadow on the small rook.
  - With reduced motion, the global rule shows the final red character at once and the splash fades after 0.7s.
- **Verified**: frames captured by pausing the CSS animations at 0.6s (calm black), 1.12s (spring, glow and spill) and 1.85s (final expression), in the dark and light themes.
- **Results**: `npm run check` passed (43 files, 609 tests, build OK).

### Splash: seismic shockwave reaction (2026-12-08)

The design, colours, glow, rook transformation, eyes, duration (2.45s) and startup behaviour are unchanged.

- **Independent squares**: each of the nine squares is now its own animated element.
  - The board no longer clips; corner rounding is applied per square.
  - The board shadow is a static layer behind the grid.
  - The red light spill is now drawn per square: each square shows its third of one board-wide gradient (`background-size: 300%`, position from `--col` / `--row`), so it travels with the square.
- **Quake** (`QUAKE` table plus `@keyframes splash-quake`):
  - The eight surrounding squares are pushed outward from the rook. Edges move 8px; corners move 7/7px, about 10px along the diagonal.
  - Each square shakes perpendicular to its push and tilts 2–4°.
  - Then a damped spring brings it home with a subtle overshoot (−18%, then +6%).
  - Start times follow the expanding shockwave ring: edges at 1.06–1.075s, corners at 1.12–1.135s.
  - The centre square is the epicentre and does not move.
  - The animation has no fill mode, so every square ends exactly at its original position.
  - The earlier whole-board impact is removed.
- **Measured** (paused CSS animations, offset in px per square):
  - 1.09s: edges 4–6, corners 0 (ripple).
  - 1.18s: peak, 7.7–9.6.
  - 1.6s: 0.8–1.7.
  - 1.95s: all 0, before the exit at 2.0s.
- **Results**: `npm run check` passed (43 files, 609 tests, build OK).

## Mobile study view: Opening Explorer and Learn (board-first)

Below the `lg` breakpoint (`BELOW_LG_QUERY`, under 1024px) the Explorer and training screens use a distraction-free study layout. At lg and wider, the desktop layout is unchanged; it was checked at 1366×768.

- **Sticky navigation**:
  - `ChessWorkspace` renders `mobileControls` directly under the board, as a sticky bar (`data-testid="mobile-controls"`) pinned to the top of the scroll area while the panel below is read.
  - It is rendered only below lg (by JS and CSS), so the panel's own navigation row is dropped there and no buttons are duplicated.
  - The Explorer and every training mode use `BoardNavBar`: 44px buttons, plus flip.
- **Explorer (compact)**, `ExplorerPanel` with `data-testid="explorer-compact"`:
  - Visible by default: breadcrumb, title, the `StudyProgress` bar ("Move n of N", a native `progressbar`), the current move with only its main explanation, a tappable "Next move" card, and the line endpoint.
  - Collapsed `Collapsible` sections: "Theory & details" (chips, description, threat / plan / warning / motifs, recorded engine check), "Other moves here" (continuations), "Lines & variations" (lines plus the variation tree) and "Move list".
- **Learn / training (compact)**, `TrainingPanel` with `data-compact`:
  - The header shows lesson progress as a bar.
  - The status row shows a "current move" chip.
  - `LearnCard variant="essential"` shows the recommended move, its explanation and the Show / Repeat actions.
  - Collapsed sections: "Explanation & alternatives" (`LearnCard variant="details"` with the opponent's idea, plan, warning and alternatives, plus the move classification details; shown only when there is content), "Move list" and "Session" (the best-move toggle).
  - Feedback, round-complete and summary cards stay visible as before.
- **No page scroll on navigation**:
  - The move list scrolls only itself (`scrollTop` math, unchanged).
  - Measured in the browser at 375×812: the scroll position stayed identical (232, then 700) across first, previous, next and last clicks, in both the Explorer and Learn.
- **Swipe** (`useSwipeNavigation`, opt-in through `ChessWorkspace swipeNavigation`, below lg only):
  - Only touch pointers count. Swipe left = next, right = previous; the direction follows the LTR board in both languages.
  - Thresholds: at least 56px, horizontal travel at least 1.6× the vertical, at most 700ms.
  - Ignored on the board (`data-swipe-ignore`), on form fields, and on horizontally scrolling elements.
  - The workspace uses `touch-action: pan-y pinch-zoom`, so vertical scrolling stays native.
- **i18n**: `mobileStudy` strings were added in English and Arabic. Checked in the browser: Arabic RTL with the light theme, and English with the dark theme; no horizontal overflow at 375px.
- **Tests**:
  - `src/tests/mobile-study.test.tsx` covers the swipe hook (accepted and rejected gestures) and the compact Explorer (single navigation bar, progress, collapsed sections, swipes).
  - `training-ui.test.tsx` adds a Learn-on-a-phone test.
  - The `matchMedia` mock lives in `src/tests/mobileMedia.ts`.
- **Results**: `npm run check` passed (44 files, 614 tests, build OK).

## UI polish pass (Opening Library, training setup, Home, free board)

- **Opening Library**: when there is only one opening, the list is a single wide row (`max-w-5xl`). The card turns horizontal by container query (`@[40rem]`: board 19rem / 22rem beside the details), with a larger title, the full description, bigger stats and four actions in one row (`@[52rem]`). With several openings, the auto-fill grid of ~17rem cards is unchanged.
- **Learn / Practice setup**: the page header is its own row spanning both columns, so the form card and the line preview start on the same line on desktop.
- **Home quick actions**: a six-track grid (lg). The short last row is stretched, so 5 cards fill 3 + 2 with no empty slot (`quickActionSpan`). On sm, an odd last card spans both columns.
- **Free analysis board**: swipe navigation enabled (same hook as the Explorer and Learn). Checked in the browser at 375px: swipe right returns to the start, swipe left moves forward again.
- **Results**: `npm run check` passed (44 files, 614 tests, build OK).

## Phase 7: Progress tracking, mastery and spaced repetition (done, awaiting approval)

Planned batches (each reported before the next): 7.1 domain and persistence (done), 7.2 Smart
Practice and Mistake Review modes (done), 7.3 My Progress dashboard (done), 7.4 progress indicators in Library,
Details, Learn and Practice, plus final docs (done).

### Batch 7.1: domain, storage, recording (2026-12-10)

- `src/progress` (framework-free, pure):
  - `srs.ts`: SM-2 variant graded by the REAL position outcome (no self-rating). first-try = 5,
    after-retry = 3 (hard pass), hinted = 2 and revealed = 1 (failures), unresolved = not graded.
    Passes: 1 day, then 3 days (2 when hard), then interval × ease (× 1.2 when hard, at least
    +1 day), capped at 365 days. A failure lapses a learned card and makes it due again after
    10 minutes. An early PASS (before the due time) keeps the schedule; an early failure counts.
    Ease starts at 2.5 within [1.3, 3.0]: +0.10 on 5, −0.14 on 3, −0.20 on a failure.
    `strength` = log(1 + interval) / log(22) (0 after a failure, 1 from 21 days); levels
    new / learning / reviewing / mastered (interval ≥ 21 days). Project rules, not a probability.
  - `progress.ingest.ts`: one card per opening position (`openingId|positionKey`, transpositions
    share a card). One review per card per session, graded by the WORST answered visit. A session id
    is applied once (re-saves with late engine classifications are ignored). Learn sessions never
    schedule cards; finished Learn lines are recorded separately (`learned`).
  - `mastery.ts`: positions of a scope = trainee decision positions of its teachable lines
    (descendants included). Mastery = average strength over ALL of them, so unseen positions count
    as 0. Line status `due` (forgotten) when a seen position is due or failed last time.
  - `queues.ts`: Smart Practice order relearn → overdue (relative to interval) → weak (lapsed, low
    ease or hard pass). Mistake Review: positions with a wrong attempt, hint or reveal whose last
    outcome was not first-try (or lapsed with interval < 7 days), newest first. Review items are
    built only when the current repertoire still has the position and one of its variations.
  - `activity.ts`: daily buckets (local days), current / longest streak, totals, recall trend.
- `SessionResult` gained optional `completedLineIds` (lines whose endpoint was reached). Same
  version 1, so older stored results stay valid.
- Storage: `localStorage` key `cot.progress`, `{ version: 1, cards, sessions, lines, learned, ingested }`.
  Up to 500 session summaries and 300 ingested ids. Corrupt or unknown data is treated as missing.
  When the key is missing, progress is rebuilt once from `cot.training.results`. Reset stores an
  empty state, so the history is not migrated back in.
- `src/stores/progress.store.ts` (Zustand): `recordSession`, `recordLesson`, `reload`, `reset`.
  It syncs across tabs with the `storage` event. `useTrainingSession` records every saved
  practice, drill or review session, and Learn lines studied to their endpoint.
- No UI yet (7.2 to 7.4).
- Results: `npm run check` passed (45 files, 637 tests, build OK). New `src/tests/progress.test.ts`
  has 22 tests: scheduler, ingestion (including a real TrainingSession result), Learn endpoint
  rounds, mastery, queues, activity, storage, migration and store.
- Browser (in-app Chromium, existing dev server): a real practice session was played. e4 first
  try, then a3 rejected, then Nf3, then End session. `cot.progress` held 2 cards (e4: grade 5, due
  in 1 day; Nf3: after-retry, grade 3) and 1 session summary. No console errors. The test data was
  removed afterwards.

### Batch 7.2: Smart Practice and Mistake Review (2026-12-10)

- Both run the existing `review` training mode. Their positions come from long-term progress
  (`src/features/training/reviewQueue.ts`, pure and tested):
  - `planQueue(kind, repertoire, scope, cards, now)` takes the cards of the selected opening.
    For a scope other than "all", it keeps only that scope's decision positions. It validates
    them against the current repertoire and caps the session at 10 positions
    (`QUEUE_SESSION_SIZE`). It also returns how many are waiting, the counts per reason
    (forgotten / due / weak), and the next due time when nothing is due.
  - `queueConfig` builds the review configuration with hints on (a hint is graded as a miss).
  - `TrainingConfig.reviewSource` (`session` | `smart` | `mistakes`) is copied into
    `SessionResult` and the progress session summaries, all optional and still version 1.
    `modeLabel` names Smart Practice sessions in the training panel and on Home.
- Practice setup: a "Your review queue" panel (`ReviewQueuePanel`) sits above the form. It follows
  the opening and scope chosen in the form and updates live from the progress store.
  - Each queue shows how many positions are waiting, with a Start button that gives the next
    session's size.
  - A queue with nothing waiting says why ("Nothing to review right now. Next review tomorrow.")
    instead of showing a disabled button.
  - Without any progress yet, the panel explains that reviews are scheduled from real answers.
- URL: `/practice?opening=…&scope=…&mode=smart|mistakes&run=1`. The queue is read once per URL and
  start (`useMemo` on the params and run key), so it never changes under a running session.
  Opening such a link with nothing waiting shows `QueueEmpty` (back to setup, or Learn). Home's
  "recent sessions" links reopen the same queue.
- The review of the session just played (existing "Review mistakes") is tagged `reviewSource: 'session'`.
- Results: `npm run check` passed (46 files, 646 tests, build OK). New
  `src/tests/review-queue.test.tsx` has 9 tests: planning, priorities, scope filter, cap, config,
  labels, relative time, the setup panel with and without progress, starting Smart Practice,
  opening Mistake Review by link, and the empty state. The progress test builders moved to
  `src/tests/helpers/progress.ts`.
- Browser (in-app Chromium, existing dev server):
  - A real practice session was played: e4, then a3 rejected, then Nf3. The setup panel then
    showed Smart Practice 1 (weak) and Mistake Review 1.
  - Start Mistake Review opened `mode=mistakes&run=1` at the position after 1.e4 e5, titled
    "Mistake review". Nf3 solved it on the first try.
  - The progress then held a `review` / `mistakes` session summary. The Nf3 card had 2 reviews and
    was still at a 1-day interval: an early pass keeps the schedule, as designed.
  - Back on the setup, both queues showed their explained empty states ("… Next review tomorrow").
    This was checked in Arabic RTL at 375px with no horizontal overflow.
  - The only console errors came from a Vite hot reload during editing, not from a page load.
    Test data was removed afterwards.

### Batch 7.3: My Progress dashboard (2026-12-10)

- Route `/progress` (`src/features/progress/ProgressPage.tsx`) replaces the placeholder. Everything
  on it comes from `computeDashboard(progress, repertoires, now)` (`dashboard.ts`, pure and tested).
- Content:
  - Stat tiles:
    - Day streak, with the longest streak.
    - First-try recall: first-try answers / answered positions over all sessions.
    - Due for review: Smart Practice positions due now, plus how many weak ones remain.
    - Positions mastered: out of every repertoire position.
  - A totals line (sessions and training time).
  - "Recommended next": at most 3 working links, in priority order:
    1. A first lesson when nothing was practised yet.
    2. Smart Practice when positions are due.
    3. Mistake Review when mistakes are open.
    4. Keep the streak when it is not extended today.
    5. The weakest practised variation (mastery under 45%).
    6. The first root variation never practised (Learn).
  - Charts, plain HTML/SVG with no chart library:
    - Positions answered per day over the last 30 local days: columns with 4px rounded data ends
      from one baseline, a clean axis maximum (1/2/5 × 10ⁿ) and a hover/focus tooltip per column.
    - First-try recall per session over the last 20 sessions with answered positions: a 2px
      non-scaling line, 8px dots ringed in the surface color, the last value labelled, and a
      tooltip per dot.
    - Both are single series (no legend), have a "Show as table" view and stay `dir="ltr"` in Arabic.
  - Opening mastery per opening:
    - A hero percentage, a stacked level bar (mastered / reviewing / learning / not practised) with
      a legend, and the mastery definition.
    - Then every variation (indented by depth) with its own small bar, percentage, a due badge and
      a Practice link.
- Level colors are a one-hue sequential ramp from tokens (`color-mix` of the accent with the panel
  surface), so the order holds in the dark and light themes. Text never uses the data color. The
  darkest step is under 3:1 contrast on the panel (dataviz validator), so the counts are always
  shown as text and in the bar's accessible label.
- Mastery rule refined (`scopeDecisionKeys`): for a variation, category or selection, a decision
  counts only when its answer leads into the scope's own positions (`specificKeys` of the
  variation or a descendant).
  - Why: before, the moves shared by every line (1.e4 2.Nf3 3.Bc4) made every variation look
    practised after one session, so "start a new variation" could never be suggested.
  - The move that defines a variation counts for it (4.d3 / 5.d3 for the Pianissimo). The position
    after 3...Bc5 counts for the Giuoco Piano, the Pianissimo (via 4.d3) and the Evans (4.b4).
  - The whole-opening figure still counts every position. Scoped Smart Practice / Mistake Review
    queues follow the same rule.
- An empty dashboard (no sessions and no Learn lines) explains what will appear, with Learn and
  Practice links.
- Results: `npm run check` passed (47 files, 656 tests, build OK). New
  `src/tests/progress-dashboard.test.tsx` has 9 tests: model, shared-position rule, queue counts,
  recommendation order, axis maxima, empty state, tiles / charts / table / mastery rows and links,
  and Arabic. The App test now checks `/settings` as the remaining placeholder and `/progress` as
  the dashboard. The progress and queue tests were updated to the refined rule.
- Browser (in-app Chromium, existing dev server):
  - The empty state rendered.
  - Nine temporary sessions over 12 days were seeded through the app's own modules with real
    repertoire positions. The dashboard then showed a streak of 5, recall 62% (39 of 63), 9 due,
    3 recommendations, both charts (tooltip "9 positions · 1 session"), the Italian Game at 3%
    and per-variation rows with due badges.
  - Checked at 1440×900 and in Arabic RTL at 375px with no horizontal overflow and no new console
    errors. The test data was removed afterwards.

### Batch 7.4: progress indicators across the app (2026-12-10)

- One shared indicator, `ScopeProgress` (`src/components/progress/ScopeProgress.tsx`), with the
  hook `useScopeProgress` (`useScopeProgress.ts`). It reads `useProgressStore` and uses the same
  `scopeMastery` rule as the dashboard, so every figure matches My Progress. It is keyed by the
  scope's URL form and recomputed when cards or learned lines change (live after a session).
  - `compact`: label, small level bar, percentage, due badge. Renders NOTHING until a position of
    the scope was practised, so a fresh library and fresh variation cards stay as before.
  - `full`: adds "N of M positions practised" (or "N of M lines learned" in Learn) and says
    "Not practised yet" when empty.
- Where it appears:
  - Opening Library card: compact, under the coverage numbers (whole opening).
  - Opening Details hero: full (whole opening). Variation cards: compact, per variation (the
    variation rule: only decisions that lead into the variation count).
  - Learn and Practice setup: full, for the selected opening and scope, under "What to train".
    Practice shows the due count; Learn shows the studied lines instead.
- Not added: indicators inside a running session (the session panel already shows the live
  session numbers; long-term figures there would compete with the feedback).
- New messages: `progress.indicator` (en/ar), Arabic plural forms through the existing helpers.
- Results: `npm run check` passed (48 files, 662 tests, build OK; the existing chunk-size warning
  remains). New `src/tests/progress-indicators.test.tsx` (6 tests): hidden on an empty library,
  value / due / accessible name on the library card, "not practised yet" in the hero, only practised
  variation cards marked, Practice and Learn setup texts, live update after a recorded session in
  Arabic.
- Browser (in-app Chromium, dev server in tunnel mode): with the temporary demo data the library
  card showed "Mastery 2% · 6 due", the Fundamentals and Giuoco Piano cards their own figures
  and due badges, other variation cards nothing; the Practice setup in Arabic RTL at 375px showed
  the indicator with no horizontal overflow. No console errors except the expected HMR WebSocket
  failures of tunnel mode on localhost.

### Phase 7 summary

- Progress lives in localStorage `cot.progress` v1 (migrated once from `cot.training.results`).
- SM-2 variant graded by real outcomes; one card per opening position (transpositions share it).
- Smart Practice and Mistake Review run on review mode from the saved cards.
- `/progress` dashboard; indicators in Library, Details, Learn and Practice setup.
- Still for later phases: reset / export / import of progress and its settings UI (Phase 8),
  Playwright e2e of the flows (Phase 9).

## Phase 7.5: database, authentication and cloud sync (Supabase) (done, approved 2026-12-11)

Decision 2026-12-10 (the user's Phase 7.5 prompt): the earlier "no backend, no auth, no external
DB" rule is lifted for Supabase Auth + PostgreSQL only. Guest mode stays fully functional, and
Stockfish stays in the browser. Setup steps: `docs/SUPABASE_SETUP.md`.

Audit of local data (what accounts must carry):

| Data                           | Where today                                     | Cloud table                         |
| ------------------------------ | ----------------------------------------------- | ----------------------------------- |
| Session results (history)      | localStorage `cot.training.results` (newest 20) | `training_sessions` (immutable)     |
| SRS cards, line progress       | localStorage `cot.progress` v1                  | `position_cards`, `line_progress`   |
| Session summaries, learned     | `cot.progress`                                  | derived from `training_sessions` / `line_progress` |
| Game reviews (analysis cache)  | IndexedDB `cot-reviews` / `reviews`             | `game_reviews` (immutable, versioned key) |
| Explored variations            | IndexedDB `cot-reviews` / `variations`          | `game_variations`                   |
| Imported games                 | in memory (review store), current game in sessionStorage | `saved_games`              |
| Chess.com / Lichess username   | localStorage `cot.review.source`                | `chess_accounts`                    |
| Settings                       | `cot.theme`, `cot.locale`, `cot.sound`, `cot.backdrop`, `cot.ui` | `user_settings` (per-field merge) |

Batches (each reported before the next):

1. 7.5.1 foundation: client, env config, migrations, RLS tests (done).
2. 7.5.2 (done) auth UI: Login / Sign up / email verification / password recovery / persistent session,
   profile (display name, chess usernames), logout; entry points on Home and mobile navigation;
   en/ar, RTL, themes.
3. 7.5.3 (done) consent-based migration of local data into the account (idempotent ids, no duplication,
   local data kept until the upload is confirmed).
4. 7.5.4 (done) sync engine: per-user local partitions (session isolation), offline outbox, pull / push,
   conflict rules (sessions: union by id; cards: rebuilt from the session log when both sides
   changed; lines: max of counters; settings: newest per field; variations: newest edit).
5. 7.5.5 (done) saved games, versioned analysis cache sync, final tests and docs.

### Batch 7.5.1: foundation (2026-12-10)

- Dependencies (exact versions, released at least two weeks earlier): `@supabase/supabase-js`
  2.119.2 (MIT), dev `@electric-sql/pglite` 0.6.0 (Apache-2.0, PostgreSQL in WebAssembly for tests).
- `src/cloud/cloud.config.ts`: reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
  Missing config means guest mode. A secret key (`sb_secret_...` or a JWT whose role is not `anon`)
  or a non-https URL (http only for localhost) is refused and also means guest mode.
- `src/cloud/supabase.client.ts`: lazy singleton (`getSupabase()` is null in guest mode). PKCE
  flow, persisted session under `cot.auth`, auto refresh. Nothing imports it yet, so the bundle is
  unchanged.
- `.env.example` (no values), `src/env.d.ts` (typed env).
- `supabase/migrations/20261210120000_initial_schema.sql`:
  - Tables: profiles, user_settings, chess_accounts, training_sessions, position_cards,
    line_progress, saved_games, game_variations, game_reviews.
  - Owner column defaults to `auth.uid()`. ON DELETE CASCADE from `auth.users`.
  - RLS enabled and forced, owner-only policies with `(select auth.uid())`. All privileges
    revoked from `anon`. Profiles: created by a SECURITY DEFINER trigger at sign-up, the client may
    only update `display_name`.
  - Immutable training sessions and game reviews. Revision / updated_at triggers. Check
    constraints for sizes and values. `delete_my_data()` (SECURITY INVOKER).
- Tests:
  - `src/tests/database-rls.test.ts` (35 tests) on PGlite with `supabase/tests/auth-shim.sql`
    (roles, `auth.users`, `auth.uid()` from JWT claims, Supabase's default grants). Covers RLS
    forced on every table, profile creation, owner-only read / write per table, refused cross-user
    insert / update / delete / reassignment, immutability, no anon access, idempotent uploads,
    revisions, checks, `delete_my_data` and account deletion cascade.
  - `src/tests/cloud-config.test.ts` (6 tests).
- Results: `npm run check` passed (50 files, 703 tests, build OK).
- Not verified: the migration on a real Supabase project (none exists yet; the user creates it,
  see docs/SUPABASE_SETUP.md). PGlite is plain PostgreSQL, so the policies behave the same, but
  Supabase-specific objects come from the shim.

### Batch 7.5.2: accounts UI (2026-12-10)

- Ports (`src/cloud/auth.port.ts`): `AuthPort` (session, events, sign up / in / out, resend,
  password reset, password update) and `ProfilePort` (display name, chess usernames), plus shared
  validation (email, 8-character passwords, display name ≤ 40, chess username pattern = the
  database check) and `safeNextPath` (same-site paths only, no open redirects).
- Supabase adapters (`supabase.adapters.ts`): errors mapped by their documented `code` (never by
  message text). Sign-out is local (this device). Password reset reports only transport problems,
  so it never reveals whether an address has an account. Sign-up answers the same for existing
  addresses (Supabase behaviour with email confirmation on).
- `cloud.runtime.ts`: the Supabase client and adapters are dynamic imports. The guest build never
  downloads them (own chunks, about 56 kB gzip, loaded only with a valid configuration).
- `stores/auth.store.ts`: status `disabled | loading | guest | signed-in`, user, profile, chess
  accounts, recovery flag. Started once from `AppLayout`. A different account never inherits the
  previous profile (tested on every intermediate state).
- Pages (`src/features/account`), all inside the normal layout, en/ar, RTL, both themes:
  - `/login`: email + password with show/hide, `?next=` return, "forgot password", resend
    confirmation when the address is not confirmed, continue as guest.
  - `/signup`: optional display name, password + confirmation, then a "check your email" screen
    with a 60-second resend cooldown.
  - `/forgot-password`: neutral answer.
  - `/reset-password`: new password after the recovery link (PKCE: open it in the same browser).
  - `/auth/callback`: landing page of the confirmation link.
  - `/account`: email + verified badge, display name, Chess.com / Lichess usernames (saved to
    `chess_accounts`), password change, sign out. Until 7.5.4 it says that training data is not
    synced yet (7.5.3 adds a one-time import, not ongoing sync).
  - In a guest-only installation the pages show "Accounts are not set up here".
- Entry points (hidden in guest-only installations, so no control appears that cannot work):
  sidebar row above Settings, mobile top-bar button and drawer row, Home invitation card (guest)
  or "Signed in as" card.
- Tests: `src/tests/auth-ui.test.tsx` (20 tests) with an in-memory fake backend
  (`src/tests/helpers/cloud.ts`): helpers and error mapping, guest-only hiding, validation, sign-up
  + resend + cooldown + confirmation, no enumeration (sign-up and reset), callback success and
  failure, sign in with return path, wrong credentials, unconfirmed email, network error, guest
  exit, recovery, account redirect, profile and username editing with validation, password change,
  sign out and account switch isolation, Arabic.
- Results: `npm run check` passed (51 files, 723 tests, build OK). Bug found by the tests: the
  display name form remounted after saving and lost its "Saved." message (fixed).
- Browser: a temporary second dev server (port 5175, gitignored `.env.uicheck.local` pointing to
  the non-existent `https://ui-check.invalid`, removed afterwards).
  - Entry points appeared.
  - Sign-up validation messages showed.
  - A sign-in attempt showed the translated "No connection to the server" message.
  - Arabic RTL at 375px in the light theme had no horizontal overflow.
  - The only console error was the expected DNS failure of the fake address.
  - The tunnel dev server (no configuration) is unchanged: guest only.
- Not verified: real Supabase email delivery, confirmation and recovery links (needs the user's
  project).

### Batch 7.5.3: consent-based import of guest data (2026-12-11)

- Migration `20261211090000_merge_functions.sql` (schema v2): `merge_position_cards(jsonb)`,
  `merge_line_progress(jsonb)`, `fill_user_settings(jsonb, bigint)`.
  - All are SECURITY INVOKER (RLS applies, owner = `auth.uid()`), executable by `authenticated`
    only, with batches capped at 500 rows.
  - The database itself refuses to move data backwards, so two devices importing at once cannot
    lose reviews:
    - A card is replaced only by one with more reviews, or the same reviews and a later review.
    - Line counters and times only grow.
    - Settings fill missing fields only.
- `src/cloud/migration.ts` (pure planner):
  - `planMigration(local, remote)` uploads only what the account lacks or what is strictly further
    along.
  - Sessions are a union by id (immutable).
  - Cards: more reviews win, then the later review; on a full tie the account's copy stays.
  - Lines: max of completions / times, and `learned` is folded into `learned_at`.
  - Settings (theme, locale, sound, backdrop; not the device-only sidebar width) and Chess.com /
    Lichess usernames are added only where the account has none.
  - `verifyMigration` re-reads the account and counts missing records.
  - `localFingerprint` identifies the imported data, so later guest progress is offered again.
- `src/cloud/cloud.rows.ts`: local record <-> row mapping (payload / card format versions);
  malformed rows read back are skipped.
- `DataPort` (`fetchRemote`, `upload`) in `auth.port.ts`.
  - Supabase adapter: paged selects (1000 rows), batches of 200.
  - Sessions use upsert with `ignoreDuplicates`; cards, lines and settings go through the RPCs;
    usernames are insert-if-absent.
- `src/stores/migration.store.ts` + `MigrationDialog.tsx` (mounted once in AppLayout):
  - After sign-in, when this browser has guest training (settings alone are not asked about), a
    dialog shows the real counts with Import / Not now / Keep separate.
  - Nothing is ever imported without the click.
  - The decision is stored per account and local-data fingerprint in `cot.migration`:
    - Not now asks again next time.
    - Keep separate does not, until new guest progress appears.
    - Every account is asked separately.
  - Import fetches, plans, uploads, re-reads and verifies; only then is it marked imported. On
    failure the error and Try again are shown and nothing is marked.
  - Local data is never changed or deleted.
- Account page: "This browser's guest data" section with the status (not imported / imported /
  kept separate) and Import now.
- Tests:
  - `migration.test.ts` (8): merge rules, idempotency, settings / username gaps, fingerprint,
    verification.
  - `migration-database.test.ts` (6) on PGlite with every migration and RLS: full import passes
    every constraint and verifies, importing twice changes no row count, a second device merges
    without loss or duplicates, the database refuses a stale card sent directly, accounts stay
    apart, anon cannot run the functions and oversized batches are refused.
  - `migration-ui.test.tsx` (9): offer only for signed-in users with progress, consent before any
    upload, local data untouched, no repeat after import, Not now vs Keep separate, per-account
    offer, re-offer for new progress (only the new session uploaded), failure + retry, already
    complete account, Account page section, Arabic.
- Results: `npm run check` passed (54 files, 746 tests, build OK; Supabase still in its own
  chunks).
- Browser (existing dev server, no configuration):
  - Guest mode unchanged.
  - The dialog was shown by setting a signed-in state in memory with temporary progress: English
    desktop, Arabic RTL at 375px with no overflow, no console errors.
  - The temporary data was removed afterwards.
- Not verified: the import against a real Supabase project (needs the user's project; the same
  rows and functions run in the PGlite tests).

### Batch 7.5.4: sync engine and session isolation (2026-12-11)

- Session isolation (`src/storage/storage-scope.ts`):
  - Guest data keeps the plain keys `cot.progress` and `cot.training.results`.
  - A signed-in account uses `<key>@<userId>`.
  - The auth store switches the partition on sign-in, sign-out and account switch. The progress
    store and the Home stats reload, so an account never sees or writes the guest's or another
    account's training.
  - The 7.5.3 import reads the guest partition explicitly.
  - Device preferences (theme, language, sound, background, layout) are not partitioned.
- Migration `20261211150000_settings_sync.sql` (schema v3): `merge_user_settings(changes, stamps)`.
  - Newest change per field: a field is written only when its client stamp is newer than the
    stored one.
  - Every changed field needs a numeric stamp. SECURITY INVOKER, authenticated only.
- Pure rules, `src/cloud/sync.ts`:
  - `pullProgress` merges the account into this device's copy: sessions union (newest 500 kept
    locally), strictly further-along cards, line and lesson maxima. It returns the same object
    when nothing changed.
  - `pushPlan` is the import planner without settings.
  - `mergeSettings` applies the newest per field, and never uploads a field this device never
    changed.
  - Deviation from the plan: cards are not "rebuilt from the session log" when both sides
    changed. Summaries do not carry per-position outcomes, so the copy with more reviews (then
    the later review) wins, here and in the database.
- Settings stamps (`src/stores/settings-stamps.ts`, key `cot.settings.stamps`):
  - Every local change of theme, language, sound or background is stamped.
  - Values that come from the account are applied without being stamped as local changes.
- Sync store (`src/stores/sync.store.ts`, started once in AppLayout, only while signed in):
  - A round is: fetch the account, pull and merge into the local partition, push the
    difference, then settings.
  - Offline first: training is always written locally first.
  - The outbox `cot.sync.outbox@<userId>` (pending session ids, change revision, last sync)
    survives reloads. Only what was pending when a round started is confirmed, so a change made
    during a round is not lost. Because pushes are computed from state, an incomplete outbox
    still cannot lose data.
  - Triggers: sign-in, local changes (1.5 s debounce), the `online` event, returning to the tab
    (more than 30 s since the last sync), every 5 minutes, and Sync now.
  - Retries after 5 s, 30 s, 2 min, then 5 min. One round at a time.
  - Results are dropped if the account changed meanwhile.
- Account page:
  - The Sync section shows: up to date / syncing / N sessions waiting / offline (changes kept
    on this device) / failed (retrying), the last sync time, and Sync now.
  - Above Sign out, a note says when unsynced changes stay on this device.
  - The "sync arrives in the next update" notice was removed.
- Device-local by design:
  - Full session results (the results screen and Home "recent" figures) stay on the device
    where the session was played. Their summaries, mastery, review schedule and lines sync.
  - An account's local copy stays in this browser after sign-out (offline cache). Only that
    account's sign-in shows it.
  - Resetting progress while signed in also needs a server delete (`delete_my_data`). There is
    no reset control yet; Phase 8 has to handle it.
- Tests:
  - `sync.test.ts` (7): pull into an empty device, no-op identity, two histories merged both
    ways, card precedence, settings per field, never uploading untouched settings.
  - `sync-database.test.ts` (6) on PGlite with RLS:
    - Two devices converge.
    - Offline work from both devices is kept (no last-writer-wins loss); the further-along
      card wins on both devices and on the server.
    - Settings follow the newest change per field.
    - An in-sync round is a no-op.
    - Accounts never mix, and anon or bad input is refused.
  - `sync-ui.test.tsx` (8): partitions and the guest restore on sign-out, upload, pull without
    echo upload, offline outbox and recovery on `online`, failed upload with the pending note
    and Sync now, account settings applied and local ones uploaded, no sync for guests, Arabic.
- Bug found by the tests: on a full tie the pull replaced cards with identical copies every
  round. Fixed: only a strictly further-along copy replaces.
- Results: `npm run check` passed (57 files, 767 tests, build OK).
- Browser (existing dev server, no configuration): guest mode unchanged. Sync is off, Supabase
  is not loaded, there are no external requests and no console errors, and no new keys are
  written.
- Not verified: sync against a real Supabase project, and the Account page sync section in a
  configured build. Both need the user's project; the same logic runs in the tests.

### Batch 7.5.5: reviewed games, versioned analysis cache and variations sync (2026-12-11)

- Local review storage (`src/review/review.storage.ts`):
  - IndexedDB `cot-reviews` v2 adds a `games` store: the reviewed game itself (PGN + metadata +
    the side it was opened for), at most 200 games, so a review can be reopened.
  - The v1 to v2 upgrade keeps existing reviews. Checked in a real browser: a v1 database with a
    review upgraded and kept it.
  - `exportRecords` / `importRecords` validate every record.
  - `createScopedReviewStorage` partitions it per account (`cot-reviews@<userId>`). Local writes
    are reported to sync; imports from sync are not.
- Review store:
  - A finished review (or a cached one opened for the first time) saves its game.
  - New `saved` list and `refreshSaved`, reloaded on an account switch.
- Analysis page: a "Reviewed games" section (newest first, 5 shown, Show all). It is synced, and
  saved reviews open instantly from the cache.
- Migration `20261211180000_games_sync.sql` (schema v4), SECURITY INVOKER, authenticated only,
  bounded batches:
  - `merge_game_variations(rows)`: the newest edit wins.
  - `put_game_reviews(rows)`: game reviews stay immutable rows. A newer analysis with the same
    identity (Reanalyze) replaces the older one with a delete + insert in one call; an older
    copy is refused.
- Pure rules and rows, `src/cloud/games-sync.ts`:
  - Games are a union by game key.
  - Reviews go by cache key = the full analysis identity (provider, game, content hash, engine
    name + build, search settings, classification algorithm version). Newer copies win, and
    results of an algorithm version this app does not know are refused on read.
  - Variations: the newest edit wins.
  - Only the newest 50 reviews and 200 games are pulled (the local bounds), so rounds stay
    stable. Everything local is pushed.
- DataPort: `fetchGameIndex` (keys and times only, no payloads), `fetchGameRecords` (reviews 5
  per request), `pushGameRecords`. Sync runs the games step after progress and settings.
- The consent import (7.5.3) also copies the guest's reviewed games, reviews and variations into
  the account. The dialog shows their count and the result. The guest copy is kept. A browser
  with only reviewed games and no training is not offered the import; documented limitation.
- Tests:
  - `games-sync.test.ts` (8): plan rules, stable bounds, variations only for known games, row
    round trips, unknown algorithm versions refused, partitions and write reporting.
  - `games-sync-database.test.ts` (4) on PGlite with RLS: a game, review and variations move to
    a second device and a second round is a no-op; Reanalyze replaces only with a newer review
    and the database refuses an older one; the newest variation wins; accounts stay apart, anon
    is refused and oversized batches are refused.
  - `sync-ui.test.tsx` (+2): a game reviewed on another device appears in the Analysis list
    after sign-in and disappears on sign-out; a game reviewed here is uploaded.
  - `migration-ui.test.tsx` (+1): guest reviewed games are listed, copied, uploaded and kept.
- Results: `npm run check` passed (59 files, 782 tests, build OK).
- Browser (existing dev server, no configuration):
  - A real Stockfish review of the sample game saved the game.
  - The Reviewed games list showed it with its accuracies (97.6% / 79.2%), and reopening it came
    from the cache in 133 ms.
  - The v1 to v2 IndexedDB upgrade check passed.
  - No console errors. The test data and the temporary database were removed.
- Not verified: games sync against a real Supabase project.

### Phase 7.5 summary

- Accounts are optional. With no configuration the app is guest-only and loads nothing from
  Supabase.
- Four versioned migrations: schema, merge functions, settings sync, games sync. Every table
  has forced RLS, owner-only policies and tests on a real PostgreSQL (PGlite).
- Only the publishable key reaches the frontend, and secret keys are refused at startup.
- Stockfish stays in the browser; the server only stores results under their full analysis
  identity.
- Guest data moves into an account only with consent, without duplication, and is never
  deleted.
- Each account has its own local partition. Sync is offline-first, with conflict rules
  enforced by the database.
- Open for later phases:
  - A progress reset while signed in must also delete on the server (Phase 8).
  - Full session results stay on the device where they were played.
  - Realtime push between open devices is not implemented; sync runs on changes, focus, coming
    online and every 5 minutes.

## Public landing page and onboarding (L1 to L6, done and approved 2026-12-11)

Built from the user's "Public Landing Page & User Onboarding Experience" prompt, in six batches:
L1 b651f6c (shells and gate), L2 4f36d2b (nav and hero), L3 5e61fdc (feature sections), L4 c077a26
(how it works, final CTA, footer, metadata), L5 e9ff6cf (sign-in and sign-up redesign), L6 e89fc61 (code
splitting, viewport sweep, these docs). Approved by the user on 2026-12-11.

### Access rule (the user's decision for L1)

"Login required, unless unconfigured". With Supabase configured, `/` shows the landing page to
signed-out visitors and every other app URL redirects to `/login?next=<full path, query and hash>`
(`src/app/routing/redirects.ts`, `safeNextPath` blocks open redirects). Without configuration the
auth status is `disabled` and the app opens directly as a local guest, exactly as before (CLAUDE.md
guest rule). `AppGate` (`src/app/routing/AppGate.tsx`) decides per auth status; the account forms
have their own `AuthLayout` without the app sidebar. Session start, `initSync` and the migration
watcher live in `App.tsx`, above the shells, so switching shells never resets them.

Exception (the user's request, 2026-12-12, awaiting approval): `/analysis` and `/analysis/free`
(`PUBLIC_APP_PATHS` in `redirects.ts`) also open for signed-out visitors. `PublicAppLayout` shows them
with the landing top bar and backdrop, without the sidebar; the moving 3D pieces are left out next to a
board, so they take no time from Stockfish. Visitor reviews stay in this browser's guest partition.
Signing out clears the open review, game list, username and free board (`forgetAccount` in
`review.store.ts`, the listener in `chess.store.ts`), so the next visitor never sees a member's game.

### Structure

- `src/features/landing/`: `LandingPage` (scroll container, fixed `ChessBackdrop`, skip link),
  `LandingNav` (sticky, glass when scrolled, mobile menu with Escape and focus return),
  `LandingHero`, `sections/` (Features with seven compositions, HowItWorks, FinalCta),
  `LandingFooter`, `AuthShowcase` (side panel of the auth pages), `PublicControls` (language and
  theme), `Reveal`/`useSeen` (IntersectionObserver reveal), `useLandingMeta` (localised title,
  description and OG text, restored on unmount), `scroll.ts` (`#features`, `#how-it-works`).
- `demo/`: `demo-line.ts` replays SAN lines with chess.js into frames (stable piece ids so pieces
  slide), `DemoBoard` (SVG board, always `dir="ltr"`, uses the active piece and board theme),
  `DemoEvalBar`, `useDemoPlayer` / `useAutoCycle` (run only while visible and the tab is shown,
  stop after a manual choice, never auto-advance under `prefers-reduced-motion`), `lines.ts`,
  `opera-review.ts`.
- Copy: `src/i18n/landing.en.ts` / `landing.ar.ts` (wired as `m.landing`), plus
  `m.auth.passwordRules`. Existing app strings are reused for modes, levels, categories and mastery.

### Honesty rules applied (CLAUDE.md "no fake evaluations, no invented claims")

- Every demo line is a real repertoire path: `landing-features.test.tsx` looks each one up with
  `findLineForPath`. The practice "wrong try" (4.h3) is legal and shown as "playable, not the line
  move", never as a mistake.
- The review demo is a real recorded review of the Opera Game made with the app's own pipeline in
  the browser (Stockfish 19, 6 threads, 128 MB, depth 16, checks at 20, algorithm v2, 2026-12-11):
  verdicts, best moves, evaluations and accuracy (96.0 / 78.2) in `demo/opera-review.ts`. The test
  replays it with chess.js (legal best moves, final checkmate). The temporary review data was
  removed from the browser afterwards.
- The Coach demo uses that same recorded data (6.Bc4 inaccuracy, best Qb3).
- Play levels and rating labels come from `PLAY_LEVELS` and the existing play strings.
- Progress numbers are demonstration data and the panel says so ("Demonstration data").
- Footer credits match `THIRD_PARTY_NOTICES.md`. No og:image yet: it needs an absolute URL on the
  production domain.

### Performance (L6)

All app routes and `AppLayout` are code-split (`src/app/routing/lazy-pages.ts`; each page has
`preload()`, and `preloadAppRoutes()` loads them all). The landing and auth pages download none of
the app pages; Stockfish's worker and WASM are never requested there. Production build: main chunk
1,168 kB -> 567 kB (gzip 350 -> 185 kB); `LandingPage` chunk 50 kB (gzip 13 kB). Sections show a
loader (`m.landing.gate.loadingPage`) while their chunk downloads. Tests that render the whole app
call `beforeAll(preloadAppRoutes)`; `lazy-routes.test.tsx` checks the real lazy path without it.

Known follow-ups (not done, to keep Phase 7.5 code untouched):
- `sync.store` -> `review.store` -> `review.analyzer` statically imports `engine.service.ts` (the
  class only; no worker is created), so it is in the main chunk.
- Both message catalogs (en and ar) are in the main chunk.

### Real results

- `npm run check` after L6: typecheck, lint (0 warnings) and build pass; tests listed in the L6
  commit message.
- Browser (dev server, real Supabase project): `/` shows the landing page signed out; deep links
  redirect to sign in with the destination kept. No horizontal overflow at 1920x1080, 1366x768,
  1280x720, 1024x768, 768x1024 and 390x844 on the landing and sign-in pages; checked in English
  and Arabic, light and dark. No external requests.
- Fixed during the checks: mobile overflow in the feature grids (`grid-cols-1`), clipped hero coach
  card at 1280 px, bidi order of the Arabic credits (Unicode isolates), oversized showcase board.

### Limitations

- The in-app browser pane used for checks was hidden, which freezes CSS animations and scroll
  events, so reveal and motion timing were verified by tests and code, not by eye.
- Playwright e2e is still not run (Phase 9).
- The real sign-up email confirmation must be tried by the user on the Supabase project.

## Board annotations: Lichess-style arrows and circles (2026-12-11)

Applies to every board (all workspaces render `src/components/board/ChessBoard.tsx`).

- Right-click a square: an outlined circle (any square, empty or occupied) instead of a filled
  square. Right-drag: an arrow with a round-capped shaft and a proportional head. Colors: plain
  green, Shift red, Ctrl orange, Alt blue. Drawing the same shape in the same color removes it,
  another color replaces it; a left click clears the user's drawings only.
- Drawn by `BoardAnnotations.tsx`, an SVG overlay (viewBox 0 0 8 8, pointer-transparent) above
  the pieces; geometry in `annotation.shapes.ts` (pure, tested). One group per owner, bottom to
  top engine, hint, training, user, each with the style's opacity, so overlapping shapes never
  darken and the app's layers never touch the user's. A preview (circle, then arrow) follows
  the pointer while the right button is held.
- Independent of everything else: last-move, selection, check and legal-move markers stay square
  overlays; app square marks (training hints, explorer marks) stay square fills
  (`board.mapping.ts`, `squareMarkColors`); classification badges and the promotion dialog stay
  above the overlay. react-chessboard's own arrows are no longer used.
- Edited in Settings since Phase 8.1: `src/themes/annotation-style.ts` (`AnnotationStyle`: colors,
  opacity, arrow and circle widths, head proportions; `mergeAnnotationStyle` clamps settings
  input) and `src/stores/annotation-style.store.ts` (`setStyle`, `resetStyle`, not persisted).
  `BoardTheme.annotationColors` was removed (arrow colors now come from the style).
- Checked: `npm run check` (66 files, 832 tests); in the browser on a guest-mode build, real
  right-click events drew, replaced and removed arrows and circles, the engine arrow stayed when
  the user's identical arrow was removed, and shapes followed a board flip.

## Landing closing section redesign (2026-12-12)

The checkered call-to-action card was replaced by a full-width scene: "Your move." above a board
in perspective, seen from White's side. `demo/PerspectiveBoard.tsx` is CSS 3D (no WebGL) with the
active board and piece themes; it is decorative and hidden from assistive technology. When it
scrolls into view, 1.e4 e5 2.Nf3 Nc6 3.Bc4 (from `HERO_LINE`) is played once and stays; reduced
motion shows the final position immediately. The board is capped by width and height so the copy
and board fit one screen. Large Arabic headings now use weight 700, because 800 fell back to Arial.

## Account pages redesign (2026-12-12)

- No card and one logo: the form sits on the page (`AuthUi.tsx`: `AuthCard`, `Field floating`),
  with floating labels, a check mark on a valid email and inline password rules. The page scrolls
  as a whole, so there is no scrollbar between the columns.
- The board beside it (`AuthShowcase.tsx`, 1024px and up) answers the form: 1.e4 on load, then each
  completed field plays the next moves up to 3.Bc4, and clearing a field takes them back.
  `auth-progress.ts` shares only the fraction of completed fields, never what was typed.
- Motion (stagger, moves, check marks, error shake) follows the global reduced-motion rule; the
  board then jumps straight to the position.
- Removed the "Guest mode keeps working" note: sign up only renders when accounts are configured,
  and then the app is members-only.

The landing page's mouse light (`usePointerLight`, `.land-light`) is one fixed layer behind every
section instead of a hero-only effect; the closing section, whose background is opaque, carries an
aligned copy. It stays still with reduced motion and without a mouse.

## Fix: dragged piece could not reach the left files (2026-12-12)

The dragged piece is a `position: fixed` overlay clamped to the board. The finished `page-enter`
animation (`both`) still held `transform`/`filter` on the page wrapper, making it the overlay's
containing block, so the clamp was off by the sidebar's width (left side, LTR only; drops were
always right). `page-enter` now fills `backwards` only (guard: `page-enter.test.ts`). Do not put a
lasting transform, filter or `will-change: transform` on an ancestor of a board.

## Plain background inside the app (2026-12-12)

The flying 3D pieces show on Home and the public landing page only; every other app page uses the
plain theme background, and the 3D scene is not loaded there. The Ctrl+K command that toggles them
is offered on Home only.

## Phase 8: Settings and persistence (done, approved 2026-12-12)

Batches: 8.1 page, board look, arrows, appearance, sound, sync (done 2026-12-12); 8.2 engine
settings (done 2026-12-12); 8.3 progress export, import and reset (done 2026-12-12); 8.4 final review
of the phase (done 2026-12-12).

### 8.1 Settings page

- `/settings` = `src/features/settings/` (`SettingsPage`, `controls`, `BoardLookPreview`); texts in
  `src/i18n/settings.{en,ar}.ts`. Every control applies and saves at once; there is no Save button.
- The preview is the app's real `ChessBoard` on its own store, so it shows exactly what the other
  pages show.
- Board colors: green (default), brown, blue, gray (`src/themes/boards/`). Own colors; the
  highlights are translucent and shared. Piece sets: the two already bundled (Cburnett, Chessnut).
- Storage: `cot.board` (`board-prefs.store.ts`: board theme, piece theme, coordinates, legal-move
  dots) and `cot.annotations` (`annotation-style.store.ts`: arrow/circle colors, opacity, widths, as
  one canonical string). Damaged or unknown values fall back to the defaults.
- `useActiveThemes.ts` reads the choice, so boards, captured pieces, the promotion dialog, previews
  and the landing boards all follow it.
- Sync: the new fields joined `SyncedSettings` / `SETTING_KEYS` (`src/cloud/migration.ts`), newest
  change per field. The settings column is JSON, so no database migration is needed. The account copy
  is validated again on read (`settingsFromRow`).
- Fixed on the way: `ChessBoard` is now always `dir="ltr"`. In Arabic the board preview on the
  Analysis page had its files mirrored.
- Tests: `settings.test.tsx`. Not tested: syncing the new fields against the real Supabase project.

### 8.2 Engine settings

- `EngineSection.tsx`; validation and storage in `src/stores/engine-prefs.ts` (key `cot.engine`).
  The live values stay in `engineStore.config`; `engineStore.configure(patch)` changes and saves them.
- Threads (1 to half the logical cores, at most 8) and hash (32/64/128/256 MB) reach the running
  worker before its next search, for every client of the shared engine. Lines (1 to 5) and the
  Standard (8 to 18) and Deep (18 to 30) depths apply to the live analysis only: game review and
  training classification keep their own depths, so stored results stay comparable.
- Device-only, not synced: the right values depend on the machine. Without the threaded build the
  threads slider is replaced by a note.
- One search still ends after 180 s (`ENGINE_TIMEOUTS.searchMs`), so a very deep search on a slow
  machine may stop before its target depth; the panel shows the depth reached.
- Checked with the real engine in the browser: 6 threads/128 MB/3 lines, then 2 threads/256 MB/1
  line/depth 14 on the same worker.

### 8.3 Progress export, import and reset

- UI: `DataSection.tsx`. Files: `src/storage/progress-file.ts` (pure). The file holds training
  progress only: no account, usernames, settings or reviewed games.
- Import validates every record field by field, skips damaged ones (and says how many), and merges
  with the sync rules: it never removes or lowers progress, and importing twice changes nothing.
  Signed in, the result syncs like any local change.
- Reset: `resetProgress()` in `sync.store.ts`. Guest: this browser. Account: server first, then
  here; if the server part fails, nothing is deleted here. Session history
  (`cot.training.results`) goes too. Reviewed games, usernames and settings stay.
- `delete_my_data()` is NOT used: it also deletes games, usernames and settings. The adapter deletes
  the three training tables under RLS instead. No database migration was needed.
- Other devices: the reset time is stored in the account's settings row (`progressResetAt`). On its
  next round a device that has not applied it yet (`cot.progress.reset@<userId>`) drops what it
  trained up to then BEFORE uploading, once. So old progress cannot come back, training done after
  the reset stays, and a backup restored after it stays although its dates are older.
- Limits: the comparison uses device clocks, so a device with a wrong clock can keep or drop the
  wrong sessions around the reset; a tab still running a build older than 8.3 ignores resets.
- Tests: `progress-data.test.tsx`, and the reset against real PostgreSQL with RLS in
  `sync-database.test.ts`. Not tested against the real Supabase project.

### 8.4 Final review

Fixed:

- Two open tabs: board, arrow and engine settings changed in one tab are taken over by the others
  (`storage` events). Before, the next change in the second tab wrote its older values back.
- A progress reset that waits for a running sync round checks that the same account is still signed
  in before it deletes anything.
- After the delete confirmation closes, keyboard focus stays in the section.
- Removed `PlaceholderPage`, its texts and the `phase` field of the navigation items: every section
  is functional. README: Settings section, correct engine defaults.

Checked in the browser (guest build): text contrast of at least 4.5:1 on the Settings page in
English and Arabic, light and dark; no horizontal overflow at 1440, 1280, 768 and 390 px; every
control has a name; keyboard use with a visible focus ring; two tabs; all eight sections open; an
unknown address goes to Home; no console errors. `npm run check`: 69 files, 870 tests passed.

Open: theme, language, sound and the Home background do not follow live in a second tab (it picks
them up on reload). Settings sync and the account reset are tested with fakes and, for the
database part, PostgreSQL (PGlite) with RLS, not with the real Supabase project.

## Phase 9: testing, performance, polish

Batches: 9.1 end-to-end tests (done 2026-12-12); 9.2 performance (done 2026-12-12); 9.3 visual polish
(done 2026-12-12); 9.4 README and final check (done 2026-12-12).

### 9.1 End-to-end tests

- `npm run e2e`: 22 tests in headless Chromium, passed. The interactive ones also passed three times
  in a row (39 of 39). `npm run check`: 69 files, 871 tests passed.
- `playwright.config.ts` builds and serves two versions of its own, never the dev server, because
  `.env.local` points at the real Supabase project: guest (4174) and members (4175, invented address).
- `e2e/fixtures.ts`: every test also fails on an uncaught error, a console error or an external
  request that the test does not mock.
- Covered: all sections, unknown address, no sideways scrolling at five sizes, Arabic, phone menu;
  drag and drop, promotion, keyboard; a lesson and a practice session up to My Progress and after a
  reload; a game against the real Stockfish and a full review; Lichess list and a failing Chess.com;
  settings and the progress backup file; landing page, gate and a refused sign-in.
- Found and fixed: after a page reload, a saved review waited for the whole engine (about 99 MB)
  before it opened. It now opens at once when the game, engine build, settings and algorithm version
  match (`latestReview`, `isCurrentBuild`); the engine loads in the background.
- Not covered: signing in and syncing against a real Supabase project, Firefox and Safari, touch
  gestures on a real phone.

### 9.2 Performance

Measured on production builds, old and new side by side: headless Chromium, cold cache, gzip,
10 Mbit/s, 40 ms latency, CPU slowed 4 times, median of 5 loads. "Heading" = the page's own heading is
on screen. "Blocked" = total blocking time in the first seconds. Lab numbers, not field data.

| Page                        | Heading before → after | Blocked before → after |
| --------------------------- | ---------------------- | ---------------------- |
| Home (guest)                | 2245 → 1382 ms         | 2788 → 1078 ms         |
| Openings                    | 2049 → 1378 ms         | 831 → 458 ms           |
| Opening detail              | 2607 → 1777 ms         | 934 → 521 ms           |
| Explorer                    | 2459 → 2043 ms         | 1136 → 1024 ms         |
| Learn                       | 2136 → 1693 ms         | 758 → 430 ms           |
| Practice                    | 2191 → 1698 ms         | 867 → 465 ms           |
| Free analysis               | 2194 → 1986 ms         | 852 → 596 ms           |
| My Progress                 | 1798 → 1224 ms         | 763 → 419 ms           |
| Settings                    | 1341 → 1043 ms         | 121 → 121 ms           |
| Play, Analysis, landing, login | no real change      | no real change         |
| Home, signed in             | 2417 → 1475 ms         | 1832 → 1498 ms         |

First paint was and is about 0.6 s; layout shift about 0.

- Repertoire build: lines share most first moves, so each (position, move) is replayed once per
  build (`ReplayMemo` in `line.parser.ts`). Nothing is skipped: every line is still validated, and
  the resulting graph is byte-identical (SHA-256 of its serialization before and after).
- `preloadFirstScreen` (`lazy-pages.ts`, called in `main.tsx`): layout and page download together,
  next to the account check, instead of one after another. A new route needs an entry in `BY_PATH`.
  Not for visitors: preloading the landing page showed its heading about 0.4 s later, so it was dropped.
- 3D background: shaders are compiled before the first draw without blocking (`compileAsync`).
- Looked at and left alone: the entry file (186 KB gzip, mostly React, router, chess.js and both
  languages). Splitting it would save little and touches many modules.
- LCP is not in the table: it reported the sidebar title on some loads and page content on others,
  so before and after were not the same element.
- Not measured: real phones, and Stockfish's first download (about 99 MB, then cached).

### 9.3 Visual polish

Method: 17 screens (guest and visitor builds) captured at 1440x900 and 390x844, English and Arabic,
dark and light (136 screenshots), each with a script measuring text contrast, cut text, small touch
targets and unnamed buttons; then the same for a finished game review with the real engine.

- Light theme: accent, success, warning, danger, subtle text, chip and level colours are darker, so
  small text reaches 4.5:1. Dark theme: only the subtle text is slightly lighter. Review category
  names use `badge-text` (the badge colour mixed with the text colour; the badges themselves are unchanged).
- `components/ui/PageHeader.tsx` is the one header of section pages (Openings, Learn, Practice, Play,
  Analysis, My Progress, Settings). Use it for new sections.
- Arabic: playback buttons in training and review keep chess order (left = back), like everywhere
  else; the username field's icon no longer covers the text; counts use correct plurals.
- Arabic wording: the landing and sign-in pages now use the app's own terms (افتتاح, ذخيرة, تفريعة) and
  the Arabic product name.
- Preview boards colour their coordinates from the board theme. Selects share one arrow style. Long
  lesson names wrap to two lines. Engine, explorer and move-list buttons are taller below 1024 px.
- The explanation of a reviewed move was English in Arabic mode. It is stored in English in saved
  reviews and translated when shown (`review.reason.ar.ts`); a new sentence in
  `review.classification.ts` needs a rule there (`review-reason.test.ts` fails otherwise).
- Exempt from the contrast check: board coordinates, disabled controls, text over gradients (not
  measurable by the script, checked by eye).

Fix after 9.3 (2026-12-12): on a first visit the rook of the startup splash stood still and then was
red, because creating the 3D background froze the page for about 1.2 s at the moment of the jump (also
before 9.2). Work that blocks the page now waits with `afterSplash()` (`utils/splash.ts`). Frames drawn
during the 620 ms jump, headless Chromium, 5 loads each: guest Home 15-21 → 59-67, landing page 5-7 → 33-34.

### 9.4 README and final check

- README rewritten for the finished app: start, sections, accounts, where data lives, hosting rules,
  checks, troubleshooting, limits. `PROJECT_PLAN.md`, the phase table and `docs/SUPABASE_SETUP.md` updated.
- Clean install from the files in git in an empty folder: `npm ci` (0 vulnerabilities, engine files prepared
  and hash-checked), then `npm run check` passed: 70 files, 875 tests. `npm run e2e`: 22 of 22.
- All 136 page captures audited again: no text under 4.5:1 outside the documented exceptions, no page errors.
- `npm run openings:verify-engine`: the 17 recorded Stockfish checks gave identical results.
- Git history searched for keys, tokens and project addresses: none. Addresses contacted by the app:
  Chess.com and Lichess APIs on import, and the configured Supabase project.
- Licences: the build now ships the texts of every bundled package
  (`dist/THIRD_PARTY_LICENSES.md`); the Fluent icon licence text was missing and was added.
- Removed: 24 `.gitkeep` files, two unused index files, seven unused functions and constants. No behaviour changed.
- The project's own licence: GPLv3, the owner's decision after this batch (2026-12-12). `LICENSE` is the
  official text from gnu.org; `package.json` says GPL-3.0-only (it said ISC, npm's default).
- Still not verified: sign-in and sync on the real Supabase project, real phones, Firefox and Safari.
- Still missing: `docs/SPEC.md` and `docs/PHASE2_SPEC.md` (the original prompts are not in the repo).

## Phase 10: admin dashboard (user request, 2026-12-12)

Batches: 10.1 database and usage recording, 10.2 the `/admin` page (both done 2026-12-12).
A daily streak flame was built first (4090c91) and removed the same day (5230aca): the user will redesign it.

### 10.1 Database and usage recording

- Migration `20261212150000_admin_usage.sql` (schema v5):
  - `daily_activity`: one row per account, local day and device. The larger running total wins, so a repeated
    upload never counts twice and devices add up. Owner-only RLS.
  - `app_admins`: no policy and no privilege for client roles; filled in the SQL editor only.
  - `is_admin()`, `admin_overview(tz)`, `admin_daily(days, tz)`, `admin_users(search, sort, page_size, page_offset,
    tz)`: SECURITY DEFINER, each checks the caller first. Emails, names, dates and usage numbers only.
  - Days before an account's first recorded day are filled from its synced practice sessions and reviews.
  - `delete_my_data` also deletes the usage.
- App: `src/cloud/usage.ts` (pure), `src/stores/usage.ts` (`cot.usage@<userId>`), `DataPort.pushUsage`.
  - Counted: a visit (first open, or coming back after 30 minutes or on a new day), an opening page, the first
    answer of a training session, the user's first move in a game, a review result on screen, the first new move
    of a visit to the free board.
  - Signed-in accounts only. Nothing is recorded or stored for guests and visitors.
  - Separate from the training sync: if the migration is missing or the network is down, the app is unaffected
    and the numbers are sent later (the server takes days up to 60 days old).
- Limits: the numbers come from the user's browser, so a user could send wrong numbers about their own account
  (never about others). A page reload that reopens a review counts it again. Deleting the training progress
  keeps the usage numbers.
- Tests: `admin-database.test.ts` (11, PGlite), `usage.test.tsx` (8), `database-rls.test.ts` covers the new tables.
- Not verified: the migration on the user's real Supabase project.

### 10.2 The `/admin` page

- `src/cloud/admin.ts` (port and parsing), `supabaseAdmin` in the adapters, `src/features/admin/`, texts in
  `src/i18n/admin.{en,ar}.ts`.
- `admin` in the auth store is asked from `is_admin()` on sign-in. It only shows the link (sidebar, phone drawer)
  and the page; the database checks every report itself. Anyone else who opens `/admin` goes Home.
- Contents: accounts, new and active people; one column chart per day (eight numbers, 7 / 30 / 90 days, with a
  table view); totals since the start; accounts with email, dates and usage (search, sort and pages of 25 run
  in the database). Cards replace the table below 1280 px.
- Days follow the admin's own time zone. The page loads on opening and on Refresh; it is not live.
- If the migration has not been run, `is_admin()` fails and nobody sees the link.
- The sign-up page says that usage is counted and that the admin sees the numbers and the email.
- Tests: `admin-ui.test.tsx` (10), and one members test in `e2e/` with mocked answers (desktop and phone).
- Not verified: the page against the user's real Supabase project.

## Sidebar redesign (the user's request, 2026-12-12, awaiting approval)

A floating rounded panel of frosted glass (`.side-panel`; on Home the 3D backdrop passes behind it, on
other pages the static `.nav-light` does) with line icons (`NAV_ITEMS.icon`), one accent colour for the
current page (`.nav-active`), a full-width search field, the collapse button next to the logo, and the
account above one bar for language, theme and sound. The phone menu shares the rows (`nav.styles.ts`) and
the bar (`NavTools.tsx`). The coloured pictures stay in page headers, Home cards and the command palette.
Collapsed, and between md and lg, the tabs are 48 px high with 24 px icons (lower on short screens).
Below md (`MobileNav.tsx`): a floating glass tab bar at the bottom (Home, Openings, Practice, Analysis, Menu);
Menu opens a sheet with the other sections, the account and the tools. Pages scroll behind the bar, so `main`
has bottom padding and the page wrapper grows with its content there (checked for every page in `e2e/app.spec.ts`).
The bar slides away while the page is scrolled down and returns on the way up (`useHideOnScroll.ts`).
At the top there is no bar, only the logo, page name, search and account over the page (`.top-veil`). The top padding of
`main` also keeps the sticky move controls below them.

Phones show `/admin` accounts as one line each (email, name, joining date); the arrow opens the numbers. Wider screens are unchanged.

## Icons instead of emojis (2026-12-12)

The app shows no emojis. Opening data names an icon (`CategoryIcon`), `src/components/openings/icons.ts` maps it to a
Lucide line icon (chess pieces where they fit), and `IconTile` draws section icons on an accent tile. The Fluent Emoji
pictures (`public/icons/nav`) are gone. `src/tests/no-emoji.test.ts` keeps emojis out of `src`.
The unslop skill (heydamir/unslop, CC BY 4.0) is in `.claude/skills/unslop`; only its icon rules were applied. It is a
development tool and is not part of the built site.

## Practice and Learn setup simplified (2026-12-13)

`TrainingSetup` asks one question (what to train) and has one filled button; Practice adds a guided/drill
switch that explains the chosen mode only. Everything else has defaults behind "More options". The
opening field appears once a second opening is registered, the start position only for a single variation,
and the board preview is hidden on phones. `ReviewQueuePanel` is one line for the whole opening (no longer
for the selected scope; `?mode=smart&scope=...` links still narrow it) and is absent when nothing waits.

## Training session panel and smooth pieces (2026-12-13)

`TrainingPanel` reads top to bottom: status, feedback, one action, moves. "Move details" (classification)
and "Recall accuracy" (session statistics) are closed disclosures; pause, best moves, explore, settings and
end live in `SessionMenu`. `HintPanel` shows the newest hint only, and a reveal replaces the feedback card
instead of repeating it.

Pieces: Chrome on a graphics card smooths SVG edges with four levels, which looks jagged at 1x.
`src/components/board/piece-raster.ts` draws each piece once per pixel size on a software canvas (full edge
smoothing, light from above, soft shadow); `PieceImage` uses it everywhere and keeps the SVG until it is
ready or when there is no canvas. The artwork files are unchanged.

## Taken pieces in every game, new wooden sounds (2026-12-13)

`ChessWorkspace` hands each custom player bar a `captures` row (taken pieces and material difference), so
Play and Review show it under the names like the other boards. It follows the displayed position.

Sounds are now rendered as samples in `src/audio/wood.ts` (wooden modes, contact tap, short room
reflections) and played by `synth.ts`. Still original and without audio files. Not judged by ear by Claude.

## Ratings calibrated on Chess.com: algorithm v3 (2026-12-13)

> The accuracy formula, the score scale and the verification depth were replaced by v4 ("Accuracy closer to Chess.com").

Request: make move verdicts and accuracy agree with Chess.com's Game Review. `CLASSIFICATION_ALGORITHM_VERSION = 3`, so
reviews saved by v2 are ignored and the game is analysed again when it is opened.

Evidence, collected read-only from the user's own Chess.com account and public games:
- 24 Game Review screens (1,332 moves, ratings 382 to 3452, mostly 400 to 800): verdict and evaluation of every move and
  both accuracies. Anonymised in `src/tests/fixtures/chesscom-reviews.json` (no names, ids or moves).
- 205 public games with the accuracies of Chess.com's API, analysed again with this app's Stockfish at depth 16.
- The API and the review screen can disagree by 10 points or more on the same game. The screen is the target.

What changed:
- **Expected points depend on the mover's rating** (`win-probability.ts`): k = max(0.0028, −0.001 + 3.25e−6 · rating), from
  the `WhiteElo` / `BlackElo` headers. No rating (analysis board, Coach, pasted games without one) = 0.00368208, about 1440.
  Chess.com's published loss bands stay as they were.
- **Great**: a gap of 0.10 to the second move is enough right after an opponent's mistake (also in check); otherwise the move
  must be the only one that holds (gap 0.20, second move at most 0.60 EP).
- **Miss**: not when the mover is simply losing (EP after below 0.30); tolerance 0.10; missed mates count up to mate in 5; a
  much slower mate (mate in 3 or less, at least 2 moves longer) is a Miss.
- **Accuracy**: per move 100 · e^(−11.35 · loss); per player 83.7 % arithmetic + 16.3 % harmonic mean.

Measured with the old and the new code on the same data:

| | v2 | v3 |
| --- | --- | --- |
| Accuracy, our Stockfish against the review screen (36 players): mean / largest difference | 7.8 / 24.0 | 3.5 / 10.6 |
| Accuracy on 187 games NOT used for fitting, against the API (374 players): mean difference / correlation | 8.8 / 0.72 | 5.1 / 0.92 |
| Same verdict, Chess.com's evaluations (1,177 moves) | 71.7 % | 78.8 % |
| Same verdict, our Stockfish at depth 16 (882 moves) | 57.6 % | 61.7 % |
| At most one step apart, our Stockfish | 90.5 % | 93.4 % |

Limits:
- This is an approximation; Chess.com publishes neither its curve nor CAPS. Verdicts were measured on the data the rules were
  tuned on. The rest of the difference comes mostly from the engines: verdicts change with a few centipawns at a band edge.
- One more review screen, kept out of the fit, was worse with v3 (mean difference 6.0 against 4.9). Single games vary.
- Few players above 1300, so the upper part of the rating curve is the least certain. Book was not compared (different books).
- The Lichess fixture and its port are gone; they are in the git history (v2).

## Game Review page refined (2026-12-13)

Order of the summary: players, result, accuracy and counts first, then graph, key moments and notes. Engine details are one
line at the end and the accuracy explanation is a closed disclosure. Below 1024px "Start Review" comes first, and
`ReviewWorkspace` scrolls the page back to the board when the moves open or a kind of move is picked (it used to stay out of view).

- **Move badges** (`src/themes/classification.ts`): original solid artwork, one SVG per category; white on every colour is at
  least 3:1 (`classification-badge.test.ts`). Every screen that shows badges uses them.
- **Smooth edges**: badges and line icons are drawn by `piece-raster.ts` like the pieces. `SmoothIcon` turns a Lucide icon into
  a mask in the text colour; it is used on every page (see below).
- **Light glass**: `.glass-panel`, `.glass-card`, `.glass-bar` in `index.css`; only the bar over the scrolling list is blurred,
  and it is solid with reduced transparency. `Ring` is a CSS gauge.
- Arabic names: brilliant عبقرية, great رائعة, excellent ممتازة (great and excellent were nearly the same word).

## Play page refined (2026-12-13)

- The start button is a sticky bar, so it is on screen at every size; the levels scroll behind it.
- `PlayPage` scrolls `main` to the top for the setup, a new game and a rematch. The page used to keep the start button's scroll
  position, which left the board partly above the screen on phones.
- Same light glass and `SmoothIcon` as Game Review. `IconTile`, `NavTools`, the search hint and the move list use `SmoothIcon` too.
- `e2e/engine.spec.ts` checks both phone behaviours.

## Smooth icons everywhere (2026-12-13)

Every Lucide icon in the app, the landing page and the sign-in pages is rendered through `SmoothIcon` (`filled` for the play
triangle, `color` for data colours); the logo is `public/favicon.svg` drawn the same way. New icons: use `<SmoothIcon icon={X}
className="size-4" />`, not `<X />`; `src/tests/smooth-icons.test.ts` fails otherwise. `.smooth-icon` has the same default
display as an `<svg>`. Checked by comparing the position of every icon, button and text with the previous build on 16 pages,
desktop and phone.

## Accuracy closer to Chess.com: algorithm v4 (2026-12-13)

Request: the accuracy was still not close enough to Chess.com's Game Review. `CLASSIFICATION_ALGORITHM_VERSION = 4`, so a saved
v3 review is ignored and the game is analysed again when it is opened.

Evidence: 52 more review screens from the user's own account (both accuracies and the count of every verdict), 38 of them also
move by move (verdict and evaluation). The fixture now holds 62 games, 61 of them with this app's Stockfish scores too.

Causes found, and what changed:
- **Two engines, two scales.** In the same position our Stockfish 19 says +6.2 where Chess.com says about +4.0. All constants come
  from Chess.com's numbers, so winning positions looked more final than they do there. `calibratedCp` (`win-probability.ts`)
  converts first; the mean difference in expected points falls from 0.039 to 0.013. Displayed evaluations stay Stockfish's own.
- **Accuracy does not follow the rating, verdicts do.** One curve (k = 0.00257) fits accuracies better than the rating curve, which
  stays for the verdicts. Accuracy = 100 − 2.31 · (100 − mean of 100 · e^(−4.85 · loss)), limited to 0 to 100.
- **One depth per game.** Accuracy used depth 20 on critical moves and 16 elsewhere, and the gap between the two counted as a loss. It
  now uses the scan only. The cache key includes the requested depth, so a repeated review cannot mix depths either.
- **Verification depth 18 instead of 20** (deep mode still 24): the same agreement with Chess.com's verdicts, less waiting.
- **Scan searches stop at 6 s** (deep mode 20 s). A rare position needed minutes for depth 16; one 36-ply game went from
  348 s to 106 s. (Added after the 13-game run below; three of those games were run again: 3.8 against 4.1 with v3.)

Measured:

| | v3 | v4 |
| --- | --- | --- |
| Formula on Chess.com's own evaluations, 38 games read after the formula was chosen (76 players): mean / largest difference | 3.9 / 25.0 | 2.0 / 7.5 |
| Our Stockfish on those games, every constant still from the first 24 games (72 players) | 3.9 / 23.4 | 3.2 / 10.2 |
| Same verdict, Excellent to Blunder, our Stockfish (1,803 moves) | 59 % | 62 % |
| The real app, 13 games used for nothing else (26 players): mean / largest difference | 3.7 / 14.9 | 2.7 / 6.9 |

The shipped constants were refitted on all 62 games afterwards (mean 2.0 cross-validated on Chess.com's evaluations, 2.8 on our engine).
The landing page sample review (`demo/opera-review.ts`) was recorded again with v4.

Limits:
- About 2 points come from the formula (not published) and about 1 from the different engine. A deeper scan (18 or 20) did not bring
  the accuracy closer.
- Chess.com changes its own number: opening a review there recomputes it, and 15 points between the old game-list value and the
  review screen were seen. Compare with the review screen.
- Few players above 1300.

## Hosting on Vercel (2026-12-14)

Live at https://chess-opening-trainer-five.vercel.app, deployed from the `main` branch of
https://github.com/3b3azCode/chess-opening-trainer (local `master` tracks it). Setup: README "Vercel" and `vercel.json`.
Checked on the live site: cross-origin isolation, the engine file's SHA-256, and a depth-16 analysis with the
multithreaded Stockfish. The landing footer links to the source code (GPLv3).

## Landing page polish (2026-12-14)

Request: use the MotionSites skill to improve the site. One idea was taken from its "Orvante Agency" example (a sentence whose
words light up on scroll); no MotionSites media, text or code is in the project.

- Hero: the explanation card sits under the board instead of covering White's pieces, the board size follows the window height
  (1366x768 shows everything), the descender of "game" is no longer cut, and the headline gradient no longer moves.
- Play section: the Coach card is under the board too.
- `ScrollFillText` (`.land-fill`, CSS `view()` timeline): fully lit without browser support or with reduced motion.
- Feature list with links to the seven sections (`#part-<id>`), mainly for phones.
- Backdrop pieces fade behind the copy on the landing page (mask on `.landing .backdrop-canvas`); less empty space between sections.
- Footer links and review move buttons are 44 px high on touch screens.
- Light theme: the moving light layer no longer paints a second background whose edge showed as a vertical line
  (`.land-light:not(.land-light-page)`).

## Review summary, simpler (2026-12-14)

User request: less crowded, no boxes behind the counts.

- Counts have no box: the number wears its category colour (`.count-badge`), zeros are faint, the selected count gets a soft pill.
- Categories that neither player has are left out (a "not evaluated" category keeps its row).
- The graph and the key moments share one card; each key moment is one line.
- "Review notes" was removed: it repeated the table and the key moments. The engine line and the saved state moved into
  "How accuracy is calculated".

## Faster, repeatable reviews: algorithm v5 (2026-12-15)

Game Review no longer uses the shared multi-threaded engine. Each review starts its own engines
(src/review/review.pool.ts) and frees them when it ends. Live analysis still uses the shared engine.

- **Several single-threaded workers.** The pool size is half the logical cores, capped at one worker
  per 2 GB of `navigator.deviceMemory` (3 when the browser does not report memory) and at 6. The
  workers run the same build the shared engine would choose (`planBuilds`), with `Threads 1` and
  `Hash 16`.
- **One download.** The engine WASM is fetched once (usually from the HTTP cache) and handed to
  every worker as a `blob:` URL. When six workers fetched the file at the same time, Chrome failed
  with "Failed to read from a ReadableStream". Starting them one after another cost about 4.4 s each.
- **Repeatable results.** `freshHashEachSearch` sends `ucinewgame` before every search, and every
  search is bounded by depth plus a node cap (`SearchLimits.nodes`), never by time. One thread with a
  cleared hash gives the same numbers on every run and every device. Settings: scan depth 16 with
  3,000,000 nodes; verify depth 18 with 1,500,000 nodes. Deep mode: scan depth 20 with 12,000,000
  nodes; verify depth 24 with 6,000,000 nodes. `verifyMs` is now 0 (kept for saved settings).
- **Pipeline.** All positions are searched in parallel. The `inFlight` map makes a position that two
  jobs need at once go through one search. Plies reach the move list in game order. If the pool
  cannot start, the review falls back to the shared engine.
- `CLASSIFICATION_ALGORITHM_VERSION` is 5, so reviews saved earlier are analyzed again.

Measured in Chrome on the 12-core PC (65-ply game, depth-16 scan):

| Setup | Scan time |
| --- | --- |
| One 6-thread engine | 61–66 s |
| One 1-thread engine | 24–29 s |
| Six 1-thread workers | 6–8 s (plus about 4 s to load the WASM once) |

Full reviews of the same 20 recent games compared with the Chess.com API:

| Setup | Total time | Per ply | Mean accuracy difference | ≤5 points | Order flips |
| --- | --- | --- | --- | --- | --- |
| v4, shared engine | 39.6 min | 1.92 s | 3.01 | 33/40 | 2 |
| v5, worker pool | 8.6 min | 0.42 s | 2.87 | 35/40 | 2 |

Both flipped games are ones where Chess.com scores the two players less than a point apart. One
short game (29 plies) stays far off for Black in both versions (14 points), so the gap does not
come from the pool. The accuracy formula was not changed.

## Magnetic main buttons (2026-12-15)

The main call-to-action buttons lean a few pixels toward the mouse and spring back when it
leaves (src/utils/magnetic.ts, started once in src/main.tsx). A button opts in with the
`data-magnetic` attribute. These buttons have it:

- Landing hero "Get started" and the final call to action.
- Home "Continue" and "Start practicing".
- Practice setup start, Play setup start, game import "Fetch games".
- Review summary "Start move review", sign-in and sign-up submit, opening detail "Explore".

How it works:

- One delegated `pointermove` listener and a rAF ease (0.2 per frame) drive the CSS `translate`
  property. `transform` (hover lift, press scale) and the color transitions are not touched.
- The button follows 30% of the pointer's distance from its center, capped at 8 px.
- Off for touch and pen input, without `(hover: hover) and (pointer: fine)`, with
  `prefers-reduced-motion`, and on disabled buttons.
- Tests: src/tests/magnetic.test.ts.

## 60/30/10 colors: soft dark gold secondary (2026-12-15)

Until now the green accent marked everything: main buttons, links, selected tabs, borders, progress
and focus rings. Main actions did not stand out. The palette now follows 60/30/10:

- **60%, neutrals:** the dark (or light) surfaces, lines and text, unchanged.
- **Gold, only where the eye should go** `--color-secondary` (dark #c9a35a, light #8a6420; hover and
  `on-secondary` for text on it): the selected item (tab, option, toggle, current move, current
  step, open card), the current page in the navigation (`.nav-active`, `.land-navlink::after`), the
  active bar or point of a chart, the hero headline highlight, a checked switch, the review progress
  ring and the "off the main line" label. Everything else that used to be green (links, icons,
  kickers, chips, hover borders, focus rings, progress bars, ambient glows) is neutral: `fg`,
  `fg-muted`, `fg-subtle` or a faint `fg` tint. This was reduced at the user's request, so the gold
  is not spread over the page.
- **10%, green** `--color-accent`: only the main action buttons (filled, `text-on-accent`), the
  glows of those buttons (`.play-start`, `.land-cta`, final call to action) and success
  (`--color-success`, mastery colors, a won game, a correct move, a reviewed game).

A new main action button gets `bg-accent text-on-accent hover:bg-accent-hover`. Everything else
uses neutrals, and gold only for a selected or current item. Contrast: #c9a35a on the dark app background is about 8:1, and #1c1405 text on
#c9a35a is about 8:1. In the light theme, #8a6420 on white is about 5.3:1. A steel blue was tried first
and replaced the same day at the user's request. The gold is more muted than the warning amber (#f0b04a).

## Landing page polish (2026-12-15)

An audit with the motionsites-web-builder review checklist (desktop 1440x900 and phone 390x844, dark,
English) found no blocking problem: no console errors, no failed requests, no horizontal overflow.
Three small fixes followed:

- Game review: the Chess.com, Lichess and PGN chips sit next to the "Review a game" button under the
  copy, as a labelled list, instead of alone on the far side of the section.
- Small labels share one style: sentence case, no wide tracking (section kickers, footer headings, the
  hero "Demo" tag and the labels in the demo panels).
- Phones: the floating backdrop pieces fade almost completely behind the copy, so none crosses the
  headline.

The practice demo's side column was tried stretched to the board's height and kept centred: the
spread version left wider gaps between its three blocks.

## Green page headers, a colour per section (2026-12-15)

At the user's request the icon tile of every page header (`PageHeader` through `IconTile`) is green
again (the accent, as before the 60/30/10 change). `IconTile` takes an optional `tint`; the
section colours live in `src/app/feature-colors.ts` (`FEATURE_TINT`: Openings violet, Learn sky,
Practice rose, Play orange, Analysis teal, Progress amber, Settings slate; Learn and Practice match
the buttons of the opening pages). The home quick-action cards, the review queue card on Practice,
the Play panel and the last-session card on Home use them, so sections can be told apart at a
glance. The tints are for icons only, never for text or buttons.

## Puzzles, batch P1: data (2026-12-15)

The user asked for a Puzzles page built on Lichess puzzles, licence checked first. The Lichess
database page (https://database.lichess.org/) states that database exports are released under
CC0, for any use including commercial, without asking; the puzzle file has no other licence.

- `scripts/import-lichess-puzzles.mjs <lichess_db_puzzle.csv.zst>` reads the downloaded file
  (311 MB, 6,217,718 puzzles, updated 2026-12-01; not kept, not in git) and writes
  `src/puzzles/data/italian-game.json` (110 KB).
- Selection: an `Italian_Game*` opening tag (70,240 puzzles), popularity >= 85, at least 500 plays,
  rating deviation <= 90; the 60 most played in each 200-point band from 600 to 2599, so 600
  puzzles, 310 solved as White and 290 as Black.
- Row: `[id, fen, uciMoves, rating, themes, openingTag]`. As in the Lichess file, `fen` is the
  position before the opponent's move; the first move is the opponent's, the solution starts at
  the second. Game links and play counts are dropped.
- Every puzzle is replayed with chess.js twice: in the script (0 rejected) and in
  `src/tests/puzzles-data.test.ts` (legal moves, even length, alternating sides).
- Licence noted in THIRD_PARTY_NOTICES.md.


## Learning flow redesign, batch 1: one vocabulary and the stage stepper (2026-12-17)

The user asked to redesign the opening learning flow (dependent variation/line selectors, three clear
stages, navigation that always leads back to Learn, separate line and variation completion cards, a
refined side panel, per-stage progress synced to the account) and chose:
- Learn = the opening explorer (read the line, free navigation, notes, arrows); Train = the existing
  Learn mode (play the moves with arrows and help); Practice = recall (drill; guided practice becomes
  "Practice with hints", hints recorded). Mistake review is not a stage.
- Stage colours blue / teal / purple: the 60/30/10 rule is kept, green stays on main buttons only.
- Separate Train and Practice completion per line in the account: a new migration (batch 2).
- Chrome DevTools MCP failed to connect in the session, so Playwright does the browser checks. No push
  to main until the whole journey is verified (user's instruction).

Batch 1 (names and stepper, no data change):
- `src/training/stages.ts`: stages, colours, `stageOfMode` (learn mode -> train, drill/guided ->
  practice, review -> none). `m.stages` in messages.en/ar.
- Renamed everywhere by destination: sidebar /learn "Train" (AR تدرّب), /practice "Practice" (AR
  اختبر); training modes Train / Practice with hints / Practice / Mistake review; library and opening
  page "Explore" -> "Learn" (explorer) and "Learn" -> "Train" (Learn mode); explorer "Train this line"
  (AR تدرّب على هذا الخط); session summary "Practice this line" (AR اختبر نفسك في هذا الخط).
- `StageStepper` in the explorer header and the training panel (not in mistake review): the current stage
  filled in its colour, the others link to the same line (Practice: its variation) in that stage, a
  check only from saved progress (Train: `learned`; Practice: line completions). Learn has no stored
  completion yet (batch 2).
- Tests: stage-stepper.test.tsx; renamed labels in seven UI tests. Checked in a production build
  (EN and AR): Learn -> Train -> Practice -> Learn keeps the variation.

## Sicilian Najdorf, batch 2: 6.Bg5, 6.Be2 and 6.Bc4 (2026-12-18)

dataVersion 0.2.0; 5 variations, 13 lines, 100 positions. Moves: most played master moves (Lichess
masters, queried 2026-12-18); names and ECO codes: lichess chess-openings.
- `najdorf.bg5` (B94, 6.Bg5): the Poisoned Pawn 6...e6 7.f4 Qb6 8.Qd2 Qxb2 9.Rb1 Qa3 (B97); White's 8.Nb3;
  Black's alternative 7...Be7 8.Qf3 Qc7 9.O-O-O Nbd7 10.g4 b5 11.Bxf6 Nxf6 (B99 Main Line).
- `najdorf.be2` (B92 Opocensky): 6...e5 7.Nb3 Be7 8.O-O O-O 9.Be3 Be6 10.Qd2 Nbd7; 8.Be3 transposes.
- `najdorf.bc4` (B90 Lipnitsky Attack): 6...e6 7.Bb3 b5 8.O-O Be7 9.Qf3 Qc7 10.Qg3 O-O 11.Bh6 Ne8 (reaches
  B87 Sozin, Flank Variation); White's 8.Bg5; 7.O-O transposes.
- Opening ECO list: B87, B90, B92, B94 to B99 (the test checks it equals the codes reached).
- Engine (Stockfish 19, depth 20): 9...Qa3 +0.08, 10...Nbd7 +0.11, 11...Ne8 +0.01; audit of 51 Black moves
  flagged 0.
- Arabic for the new content in i18n/main-lines.ts. Names made only of notation ("6.Bc4") get an Arabic
  word in Arabic ("نظام 6.Bc4"), because every Arabic entry must contain Arabic text.

## Sicilian Najdorf, batch 1: fundamentals and the English Attack (2026-12-18)

The third opening, the first of the planned Sicilian systems for Black (src/openings/data/sicilian-najdorf,
id `sicilian-najdorf`, dataVersion 0.1.0, ECO B90). Moves: the most played master moves (Lichess
masters explorer, queried 2026-12-18); names and ECO codes: lichess chess-openings.
- `najdorf.fundamentals`: 1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6, a note on every move.
- `najdorf.english-attack` (B90, 6.Be3): main line 6...e5 7.Nb3 Be6 8.f3 h5 9.Nd5 Bxd5 10.exd5 Nbd7
  11.Qd2 g6 12.Be2 Bg7; Black's alternative 8...Be7 (opposite-side castling race to 12.g5 b4);
  White's 8.Qd2 and 7.Nf3.
- Engine (Stockfish 19, depth 20): 5...a6 +0.27, 12...Bg7 +0.26, 10...Nc6 +0.05; audit of 24 Black moves
  flagged 0.
- Arabic catalog (105 keys) loaded only in Arabic; registered in OPENING_DEFINITIONS, CATALOG_FILES and
  the engine-check files (a new test checks every registered opening has its engine checks; the page
  showed "0 engine checks" before that was added).
- Tests: sicilian-najdorf.test.ts (graph, roles, classification, ECO, engine checks); updated
  recognition (1.e4 c5 is in the repertoire now; 2.Nc3 Closed Sicilian is not), opening lists, library
  count. Checked: library (Black, 2 openings), opening page, explorer in EN and AR.
- Next batches: 6.Bg5 / 6.Be2 / 6.Bc4; anti-Sicilians (2.c3, 2.Nc3, Smith-Morra, 3.Bb5+); traps and
  Najdorf puzzles.

## Opening page: real per-user progress on the variation cards (2026-12-18)

- `src/progress/variation-progress.ts` (pure): `scopeLinesOnce` (a variation's own and nested
  sub-variations' lines, or the whole opening, each line once), `stageProgress` -> Learn / Train /
  Practice counts (Learn over every line; Train and Practice over the playable lines, so a variation
  with a trap where the trainee errs can still be completed), `ratio`, `state` untouched / partial /
  done, `mastered` from the SRS mastery system (every decision position mastered, `summaryLevel`), and
  the due count. Nothing estimated, nothing written.
- Variation cards (`VariationCard`): same layout. Untouched: unchanged (no empty bars). Partial: the
  three stage icons (filled when every line of that stage is done, outlined when some are) and an
  animated bar with the percentage (transform only, it grows to the value). Done: green border and a
  check badge on the board. Mastered: gold border, a gold trophy badge and a gold bar. The due badge
  stays. The mastery bar (`ScopeProgress`) no longer shows on cards; the header keeps it.
- Header (`OverallProgress` in OpeningDetailPage): "Your progress" with the stage icons, bar and
  per-stage counts for the whole opening, above the existing mastery line.
- Resume (`src/stores/resume.store.ts`, key `cot.resume`, per account, device-local on purpose: it
  changes on every move): the explorer records the variation, line and move; Train and Practice record
  their line or variation. The last studied variation's card gets a subtle blue ring and "Resume"; its
  parents start opened; the header shows "Last studied" with Resume. Resume opens the explorer at the
  same line and move (new `?ply=` parameter) or starts the same line (Train) / variation (Practice)
  again; a running session cannot be restored mid-way.
- Live and synced: every view reads the progress store, which sessions write at once and the sync
  store fills from the account (sign-in, focus, every 5 minutes), so cards change without a reload.
- Tests: variation-progress.test.ts (nested lines once, the three states, mastery not inferred from
  line ends, Resume targets); openings-ui.test.tsx (untouched -> partial -> done live, last studied
  card and Resume links, nested parent opened). Checked in a production build at 1440 px (EN, AR) and
  390 px (AR) with real-shaped sample progress (a mastered variation built from SRS cards): no
  horizontal overflow.

## Learning flow redesign, batch 5: completion cards and the whole journey (2026-12-18)

- `src/components/training/CompletionCards.tsx`:
  - `LineCompleteCard`: compact, in the success green (a status colour, as the puzzle "Solved"
    status; green stays the only button colour for main actions), a check that draws itself, the stage
    just finished, the line's three stage states, and "Next: <line>".
  - `VariationCompleteCard`: soft gold, a trophy that rises, "Variation complete", the stage sentence
    and real counts per stage with small bars ("2/2", "1/2", "0/2").
  - Motion (index.css): card 280 ms, check draw 360 ms, trophy 420 ms, strong ease-out; still under
    reduced motion.
- `next-step.ts`: `lineStages`, `stageCounts`.
- Explorer, end of a line: the line card (Learn) wraps the endpoint and its actions; the gold card
  above it appears only when every line of the variation is learned, with "Practice the whole
  variation" and "Learn next variation".
- Session summary: the line card only when the session really reached its end (not ended early) and
  the stage is recorded; the gold card when every line of the variation is done for that stage (after
  Train: "Practice the whole variation"; both: "Learn next variation").
- Mastery is not inferred from reaching the end of a line: the cards only state stages, mastery stays
  with the existing progress system.
- e2e `e2e/learning-flow.spec.ts` (the user's requested journey, on the two-line Maróczy variation):
  Learn a line -> Train it from the stepper (Show the move to the end) -> "Learn next" -> the other line
  -> the gold card with real counts -> reload keeps "2 of 2 lines learned" -> "Practice the whole
  variation" opens the drill -> browser back returns -> "Learn next variation". And the cards on a
  390 px phone in Arabic with no horizontal overflow. Chrome DevTools MCP was not connected, so
  Playwright ran it.
- Before pushing: the user applies `20261218100000_line_learn_stage.sql` in Supabase.

## Learning flow redesign, batch 4: navigation between stages (2026-12-18)

- `src/training/next-step.ts` (pure): `variationLines` (as in the explorer), `nextUnlearnedLine` (the
  next line of the variation whose Learn stage is not done, after the current one, then from the start,
  never the current one), `learnedCount`. Suggestions only; nothing moves the user by itself and every
  line and stage stays selectable.
- Explorer, end of a line: one primary action "Train this line"; "Learn next line" (renamed from "Next
  line", AR تعلّم الخط التالي) now opens the next UNLEARNED line (else simply the next); "Next
  variation"; and "Back to opening overview".
- Session summary (`SessionSummary`):
  - After Train: the primary action is "Learn next: <line>" (the explorer on that line); when every line
    of the variation is learned it is "Practice the whole variation" with a note; then "Train again",
    "Back to Learn" (the same line in the explorer), "Practice this line", the rest.
  - After Practice: "Practice again" leads; "Review this line" (the explorer) and "Learn next line"
    follow.
  - "Back to the library" is now "Back to opening overview" (it always opened the opening page).
  - The primary action and the overview link take a whole row (long line names were cut).
- Tests: next-step.test.ts; openings-ui.test.tsx (skips learned lines, wraps); training-ui.test.tsx
  (the Train summary's order and links, the Practice summary's label). Checked in a production build in
  EN and AR: Learn the Caro-Kann main line to its end, Train it, end the session, "Learn next" opens the
  next line in the explorer.

## Learning flow redesign, batch 3: variation and line selectors (2026-12-18)

- `Dropdown` (src/components/ui) gains, without changing its defaults (puzzles keep their look):
  `depth` per option (nested options indented with a guide line), `meta` + `metaLabel` (a trailing
  mark and its screen-reader text), `variant="large"` (taller trigger, list as wide as the trigger with
  wrapping labels, the selected option's mark in the trigger) and multi-letter type-ahead (letters typed
  within 700 ms build one search).
- Explorer (desktop and phones): two dependent dropdowns replace the line picker, its variation tree
  and the phone section "Lines & variations". Variation: every variation in tree order, nested ones
  indented, each with lines learned "2/4" (a check in the Learn colour when all are). Line: only the
  selected variation's lines (descendants' lines when it has none of its own), each with three stage
  dots (Learn, Train, Practice) from saved progress; hidden when there is a single line. Under them:
  "Line 2 of 4 · 2 of 4 lines learned" (AR "الخط 2 من 4 · الخطوط المتعلَّمة: 2 من 4"). The variation
  name stays the page's h1 for screen readers (visually the selector shows it).
- Tests: openings-ui.test.tsx (dependent lists, line statuses, nested variations, single-line
  variation hidden and counted), mobile-study.test.tsx updated. Checked in a production build at 1440
  px (EN, AR) and 390 px (AR): no horizontal overflow, lists open inside the panel.

## Learning flow redesign, batch 2: the Learn stage is stored and synced (2026-12-17)

Audit first: two of the three stages were already stored per line and synced. Train = `learned`
(the guided Learn mode reached the end; `line_progress.learned_at`), Practice = line `completions`
(a practice session reached the endpoint; Learn-mode sessions are recorded with recordLesson and never
add completions). Only Learn had no record.

- `ProgressState.explored` (`${openingId}|${lineId}` -> first time the line was read to its end in the
  explorer); older stored copies read it as {} (no version bump). `recordExploredLine` keeps the first
  time; `useProgressStore.recordExplored`; ExplorerPanel records it when the last move is shown. The
  stepper's Learn check comes from it (explorer and training panel).
- Sync: `RemoteLine.exploredAt` (optional: present only when known, so lines without it keep their
  shape), merged as the EARLIEST time on both sides (cloud/migration.ts `mergeLine`, cloud/sync.ts
  pull, dropProgressBefore, localFingerprint).
- Migration `20261218100000_line_learn_stage.sql` (schema v7): `line_progress.explored_at` and
  `merge_line_progress` with `explored_at = least(...)` (never later). Same table, same RLS (owner only,
  forced). The user applies it in the Supabase SQL editor. Before that, the Supabase adapter probes the
  column and reads lines without it (Postgres 42703), and the old merge function ignores the extra JSON
  field, so the rest of the sync keeps working.
- Tests: migration-database.test.ts (earliest time kept, later or missing values never move it, read
  back through the data port), sync.test.ts (pull and push of the Learn stage), openings-ui.test.tsx
  (reaching the end records it once and the stepper shows the check).

## Preparation for more openings, batch C: library by side (2026-12-17)

- `/openings` lists the openings in two sections by `trainingSide`: "Openings for White" then
  "Openings for Black" (a white or black dot, the side hint and the count; `library.sides`,
  `sideHints`, `sideCount` in messages.en/ar, Arabic counts with the dual and plural). An empty side is
  not shown; the lone-opening wide card still applies only when the whole library has one opening.
- With one opening per side today the page is longer than the old single row; it fills as openings are
  added (the Sicilian systems go to Black).
- Test: openings-ui.test.tsx (sections, order, which card is where, the hint and count). Checked at
  1440 px in English and Arabic and at 390 px: no horizontal overflow.

This ends the preparation phase (batches B, A, C) before the Sicilian.

## Preparation for more openings, batch A: opening translations on demand (2026-12-17)

Before splitting the opening data per opening, the usage was read: 12 places use the registry
synchronously, and Home, the library and the progress page need every opening's data (names, counts,
mastery), so loading openings one by one would save little there. What did weigh: the Arabic content
catalogs were 180 of the 424 kB of opening source and were downloaded by every user, English ones too.

- `src/i18n/content.ts`: `CATALOG_FILES` loads each opening's Arabic catalog as its own chunk;
  `loadContent(locale)` fetches all of a locale once (nothing for English; a failed download is retried
  and English is shown meanwhile); the catalogs live in a small store, `useContent` and the new
  `useContentCatalogs()` re-render when they arrive; `contentCatalogs()` is async (tests).
- Loaded before the page renders: `lazyPage(..., { content: true })` for Home, the library, the opening
  page, the explorer, Learn, Practice and Progress (lazy-pages.ts), and by `useDocumentLocale` when the
  language changes. Components that call `contentText` directly (Home, library card, opening info,
  recommendations) subscribe with `useContentCatalogs()`.
- Measured: the `labels` chunk (opening data) went from 280 kB / 72 kB gzip to 141 kB / 39 kB gzip; the
  Arabic catalogs are two chunks (12 kB and 21 kB gzip) fetched only in Arabic. Checked in a production
  build: English loads no catalog; Arabic shows Arabic on the first render of the explorer (no English
  flash); switching the language live shows the Arabic names.
- Not done (on purpose): loading each opening's English data on demand. Revisit when the library pages
  can work from a small per-opening summary instead of the full graphs.

## Preparation for more openings, batch B: puzzles on demand and an opening filter (2026-12-17)

The user plans the Sicilian (Najdorf, Accelerated Dragon, Dragon, Taimanov) in stages and asked for a
preparation phase first: data loaded on demand, a puzzle opening filter, an organized library.
Measured first: the opening data is a separate chunk (`labels`, 280 kB, 72 kB gzip) that loads with
Home and the opening pages, not for visitors; the puzzle data was inside PuzzlesPage (251 kB).

- `src/puzzles/puzzles.ts`: `PUZZLE_FILES` maps each opening to a dynamic import of its JSON, so each
  file is its own chunk (italian-game 31 kB gzip, caro-kann 31 kB gzip). `loadPuzzles(id)` fetches once
  and caches (a failed download is retried next time); `loadPuzzleSelection('all' | id)`. The
  synchronous `PUZZLES` / `PUZZLE_SETS` exports are gone. PuzzlesPage is now 31 kB (10 kB gzip).
- `PuzzleFilter.opening` ('all' or an id), a Dropdown "Opening" first in "Choose puzzles" (names in
  puzzles.en/ar `openings`, checked by puzzles-data.test.ts). The page shows "Loading puzzles…" while a
  selection downloads, and an error with Try again if it fails. The filter is kept while the app is
  open.
- e2e: choosing Caro-Kann gives 600 puzzles, every puzzle shown is a Caro-Kann one, and its file is
  requested once.

## Puzzles on phones (2026-12-17)

The user found the puzzle panel too tall on a phone, even in focus mode: Hint and Next puzzle needed
scrolling. Desktop (lg and up) is unchanged by their request.

- Below lg, `PhoneActions` replaces the big Hint / Show solution tiles and the Retry / Next row: one
  row right under the goal (Hint and Solution as small chips, Retry as an icon, Next as text; the short
  labels `puzzles.short` keep the full names as accessible names, which contain them); once done, Next puzzle as the main green button with Retry beside it, then the opening and
  the Lichess link. The move navigation moves under it. The goal icon, title, streak badge and gaps
  are smaller on phones.
- Measured at 390x844 in focus mode: the action row ends at 616 px; at 360x740 at 586 px (650 px once
  done). Without focus mode it stays above the bottom tab bar. e2e: "on a phone in focus mode, hint,
  solution and next puzzle are on screen without scrolling".

## Puzzle results sync (2026-12-17)

The user asked for puzzle progress to sync with the account, and for a puzzle streak (puzzles solved
without a mistake in a row) LATER. The data is shaped for the streak; the streak itself is not built.

- Migration `20261217100000_puzzle_results.sql` (schema v6), applied by the user in the Supabase SQL
  editor (until then puzzles simply do not sync, see below):
  - `puzzle_results` (user_id, puzzle_id, first_result solved|failed, first_at, solved_at, revision,
    updated_at); RLS enabled and forced, owner-only policy, nothing for anon; check: a clean first
    attempt has a solved_at.
  - `merge_puzzle_results(rows jsonb)`, SECURITY INVOKER, authenticated only, at most 500 rows: the
    earlier first attempt wins (outcome and time together), solved_at is the earliest clean solve;
    nothing ever moves backwards.
  - `delete_my_data()` also deletes `puzzle_results`. The progress reset (Settings) does not touch
    puzzles.
- Local store `src/puzzles/puzzle.progress.ts`, key `cot.puzzles` version 2: per puzzle `{ first, at,
  solvedAt }`; `results` (solved / failed) is derived, so the page is unchanged. Version 1 data is read
  with unknown times (0).
- `src/cloud/puzzles-sync.ts` (pure, same rules as the database), `DataPort.fetchPuzzleResults` /
  `pushPuzzleResults` (Supabase adapter, the in-memory test backend and the PGlite test backend). The
  sync store runs it as the last step of a round; a local puzzle result triggers a round (debounced),
  results pulled from the account do not.
- Before the migration is applied the server answers PGRST205 (table not found, PostgREST docs): the
  adapter returns null and the round skips puzzles (results wait on the device), so deploying first is
  safe. Tested in sync-ui.test.tsx.
- Guest puzzle results are not part of the one-time guest import (7.5.3).
- Puzzle streak (user request, same day, redesigned after the first version): `src/puzzles/puzzle.streak.ts`
  orders the records by first attempt and counts first-try solves (no wrong move, hint or solution; a
  later clean retry never counts). One miss FREEZES the streak; the next first-try solve thaws it
  without adding to it; a second miss while frozen ends it. Synced through the records, so it is the
  same on every device.
  - Badge (`src/features/puzzles/StreakEffects.tsx`, user redesign): in the puzzle's goal row, at the end
    of the line, hidden until the first first-try solve. A 48 px original flame and the number only (no
    "in a row"); frozen: a snowflake and the number in ice blue. The flame flickers once every 4.5 s.
  - Stages (`STREAK_STAGES` 10, 25, 50, 75, 100; `streakTier` 0-5): the flame levels up at each one,
    with original palettes (below 10 orange, 10 red, 25 rose, 50 violet, 75 blue, 100 gold), side
    tongues from 10, a second taller pair from 50, and a stronger glow from 25 and 75. Not TikTok's art.
  - Celebrations (raised in the page's onFinish, only for a first attempt, never on load or sync): 3, 5
    and the other fives: a card with the stage flame and the number under the goal row; every stage
    (and every 100 after 100): a 2.1 s "video" over the board with only fire and the number. The fire
    grows from a spark, its layers flicker at their own rates, the previous stage's colours turn into
    the new stage's (copies fade in: opacity only), embers rise, a flash and a ring in the stage colour,
    then the number lands with a shake. Built with Emil Kowalski's `animate` skill (strong ease-out
    0.23,1,0.32,1, transform and opacity only). Under reduced motion both show still, without sparks,
    embers, flash or ring. CSS only, no new dependency.
  - Tests: `puzzles.test.ts` (order, freeze / thaw / end, stages and milestones), e2e (clean solve shows 1; a miss
    with no run shows nothing; 2 + a solve shows the panel card at 3 and it goes away; 9 + a solve shows
    the board burst at 10, then a given-up puzzle freezes it at 10).

## Puzzles: Caro-Kann puzzles, one file per opening (2026-12-16)

The user asked what more puzzles and openings would cost in space and hosting, then for the
Caro-Kann puzzles, mixed with the Italian ones on the same page (no opening picker, their choice).

- One JSON file per opening in `src/puzzles/data/<opening id>.json`, registered in `PUZZLE_SETS`
  (`src/puzzles/puzzles.ts`); each `Puzzle` carries its `openingId`. About 110 KB (30 KB gzipped)
  per 600 puzzles, inside the lazy Puzzles chunk. Past tens of thousands of puzzles the files
  should be fetched on demand instead of imported.
- `scripts/import-lichess-puzzles.mjs <file> [opening id ...]` reads the Lichess file once for
  every opening in its OPENINGS map, or only the ids given. The Italian file was NOT rebuilt, so
  progress saved against its puzzle ids stays valid.
- `caro-kann.json`: same file version as P1 (6,217,718 rows), `Caro-Kann_Defense` family (71,451
  tagged), same selection rules, 600 kept, 0 rejected; 334 solved as White, 266 as Black. Goals:
  139 mate, 105 queen, 287 material, 69 best move.
- Fix found with this data: Lichess's `mateIn5` means "mate in 5 or more", so the goal now counts
  the solver's moves from the solution (one Caro-Kann puzzle is a mate in 7). Italian goals are
  unchanged.
- The navigation description no longer says "Italian Game tactics".

## Puzzles, batch P2: the page (2026-12-15)

`/puzzles` (`src/features/puzzles/PuzzlesPage.tsx`, lazy like the other pages) shows one puzzle at
a time on the standard workspace (no engine; the evaluation bar shows "Engine off").

- Domain, framework-free: `src/puzzles/puzzles.ts` (data, difficulty ranges Easy 600-1199,
  Medium 1200-1799, Hard 1800-2599, ten theme filters, next-puzzle choice: unattempted first,
  never the current one), `src/puzzles/puzzle.session.ts` (opponent move after 600 ms, then the
  board's moveHandler checks each solver move; on the last move any mate is accepted as on
  Lichess; a wrong move snaps back and counts; Hint marks the piece to move; Show solution plays
  the rest), `src/puzzles/puzzle.progress.ts` (results on this device, key `cot.puzzles` v1, per
  account through `scopedKey`; synced to the account since 2026-12-17, see "Puzzle results sync").
- Goal and Retry (2026-12-15, user request): `src/puzzles/puzzle.goal.ts` names what each puzzle asks
  for, from the data only: a Lichess mateInN theme gives "Checkmate in N moves"; otherwise a chess.js
  replay of the solution gives "Win the queen" (solver takes the queen, gains 5 or more) or "Win
  material" (gains 2 or more); the rest is "Find the best move". This selection: 158 mate, 146 queen,
  243 material, 53 best. The goal leads the panel with side to move and rating; the subtitle, the
  colour square and the theme chips were removed; the opening name and the Lichess link share one
  line after the end. Retry restarts the same puzzle from its first move (results keep the first
  outcome, upgraded to solved when solved later).
- Checkmate marks, on every board in a workspace (Puzzles, Play, Analysis, Learn): when the displayed
  position is a real checkmate, `checkmateMarks(fen)` (src/chess/mate.ts) finds both kings and the empty
  squares next to the mated king that the winner attacks (computed with the mated king lifted off, so
  the square behind it on the checking line counts; occupied squares are never marked).
  The mark (2026-12-15, APPROVED by the user after many rejected versions): MateSequence.tsx puts one
  small badge on the top-right corner of the mated king's square, the same size, place and disc as a
  move classification badge (`checkmateBadgeArtwork()` in src/themes/classification.ts: a red disc,
  #c93636, with the "#" of checkmate notation). It pops in as the mating move lands (320 ms, 180 ms
  delay, `.mate-badge` in src/styles/index.css) and then stays still. No square colours (no red, no
  emerald on the winner), no piece motion, no lines; the board's check glow is hidden during a mate,
  so the badge is the only mark. A plain check keeps only the board theme's red glow on the king.
  MateSequence is keyed by the position, so the badge goes when the position changes (stepping back,
  Retry, a new game); reduced motion shows it at once. Decorative (aria-hidden): the status text
  says checkmate.
  Rejected on the way (do not bring back): confetti, centred messages, crowns over the kings, square
  borders or frames, a blue marker on the attacking piece, red that looks brown on green squares, red
  lines along the mating line, comets, flipping red tiles, a board shockwave, a red king square, an
  emerald winner square, the king jumping, tilting or shaking. The user wants it small.
  Tests: src/tests/mate.test.ts (all 158 mate puzzles, checkmateMarks and checkLines; checkLines is no
  longer drawn but stays tested), e2e/mate.spec.ts (fool's mate, smothered mate, plain check, flipped
  board), the puzzles checkmate e2e.
- Bigger board (2026-12-15, user request, compared with Chess.com puzzles): `ChessWorkspace` takes
  `playerBars={false}`; Puzzles drops them (the goal card names the side to move), so on wide screens
  the board takes the full height. Also fixed for every board page: the stage cap subtracted the page
  padding although container query units already measure the content box, so height-limited boards
  were 40px smaller than the page allowed. At 1920x1080 the Puzzles board is now 1040px.
- Goal card, win effect, focus mode, no engine bar (2026-12-15, user request): the goal card comes first
  in the panel, in its goal's colour and icon (mate red with a king, queen purple, material amber,
  best move sky). (The confetti and "Checkmate. You won" badge added here were removed later the same
  day; see the checkmate marks above.) Focus (button in the panel header, Esc to leave) hides the app sidebar, the phone tab bar,
  the puzzle choice and the source line through `src/stores/focus.store.ts` (not saved; ends when the
  page unmounts; AppLayout reads it). The puzzle choice now sits under the puzzle. `ChessWorkspace`
  takes `evalBar={false}`: Puzzles never uses the engine, so the inactive bar is gone.
- Board in the middle (2026-12-15, user request): `ChessWorkspace` has an opt-in `centerBoard` (used by
  Puzzles only). An empty column as wide as the panel balances it on the board's other side, so the
  board sits in the middle of the page; the column takes only the room left once the board stage is
  at its largest, so on narrower screens it shrinks to nothing and the board keeps its size. e2e
  checks the centre at 1920x1080 (sidebar collapsed and open), 1440x900 and 1366x768.
- Move navigation (2026-12-15, user request): first / previous / next / last buttons and Left / Right /
  Home / End under the status, with the move that led to the shown board (e.g. `14... Bf5`), so the
  opponent's last move (a capture or not) can be checked. An earlier position takes no move; the
  next opponent move returns the board to the end.
- Panel: difficulty and theme filters, "solved / tried / in this selection", status line, Hint,
  Show solution, Next puzzle; after the end the opening name, the matching themes and a link to the
  puzzle on Lichess.
- Navigation: Puzzles takes Practice's place in the sidebar (Train group) and the phone tab bar.
  `/practice` keeps its route and is reached from Home (quick action and Start practicing), the
  opening pages and the review reminders; `inNavigation()` in navigation.ts decides what the menus
  list. Section colour fuchsia (#e879f9) in FEATURE_TINT.
- Tests: `src/tests/puzzles.test.ts` (helpers, session, progress), `e2e/puzzles.spec.ts` (load,
  solution, next, filters, phone width, Arabic); e2e shell tests now open Puzzles from the sidebar
  and the tab bar.

- Panel redesign (2026-12-16, user request: "less classic, more interactive, nicer buttons, the goal
  without its box"): the goal has no card or border, only a soft glow in its colour behind the icon,
  with "White to move" and the rating as two small pills (`sideToMove`, `rating`). A segmented bar
  shows the solver's moves (`puzzle-steps`, one segment per solver move: done in the goal's colour,
  the current one pulsing, red after a wrong move, grey when the solution was shown). The status line
  animates (shake on a wrong move, `animate-shake` in index.css; pop on the end). Move navigation is
  one rounded bar with ghost buttons. Hint and Show solution are tiles with a coloured icon chip
  that lift on hover; Retry and Next puzzle are quiet text buttons; after the end, Next puzzle is
  the green main button. The filters sit in one soft block; the selected difficulty is a gold pill
  that slides to it (RTL checked); a thin bar shows the solved share. Known dev-only issue (not
  changed): under React StrictMode the session's first opponent timer is cleared, so on `npm run dev`
  the puzzle waits on "Your opponent moves"; production builds and e2e are not affected.

- Wrong moves land (2026-12-16, user request): a legal wrong move is played on the board (with the
  puzzle-wrong sound as the piece lands), the session enters phase `mistake` (`wrongSquare` set, the
  board takes no move) and a red cross badge (`miss` artwork, `MoveClassificationOverlay`) sits on the
  square; after `mistakeMs` (800 ms) the move is taken back (`service.undo()`, a normal move sound) and
  the solver plays on. No red square tint (the user rejected red on the green squares for checkmate).
  Show solution during a mistake takes the move back first. Illegal moves still snap back. The page's
  separate wrong-move sound was removed (the session's sound cue plays it). Tests: `puzzles.test.ts`,
  e2e `a wrong move lands on the board, is marked, then goes back`.

## Caro-Kann Defense (Black), batch 1 (2026-12-16)

Second opening, played as Black (`src/openings/data/caro-kann`, `trainingSide: 'b'`, root 1.e4 c6).
The user approved a four-batch plan: 1 Fundamentals + Classical + Advance (this batch),
2 Exchange + Panov, 3 Advance sub-variations (Short, Van der Wiel, Tal, Bayonet),
4 2.Nc3 Two Knights, 3.f3 (named "Maróczy Variation" by Lichess), 2.c4 Accelerated Panov and the
...Nd7 5.Qe2 Ngf6?? 6.Nd6# trap.
- Moves: every move is the most played master move at its position in the Lichess masters
  database (explorer.lichess.ovh/masters, queried during authoring; source `lichess-masters`, no
  statistics shown). Names/ECO from the lichess dataset (B10, B12, B15, B18, B19 reached).
- Variations: `caro.fundamentals` (1.e4 c6 2.d4 d5; 3.Nd2 transposes to the Classical),
  `caro.classical` (B18, main line to 13.Kb1 O-O; 7.h5 transposition, 6.Nf3, 5.Nc5),
  `caro.advance` (B12, Short Variation 4.Nf3 e6 5.Be2 c5 with 6.Be3 and 6.O-O). 8 lines, no traps yet.
- Engine: `npm run openings:verify-engine -- --opening caro-kann`: 5 checks at depth 20, all
  +0.07 to +0.37 (claims "close to equal"), audit of 32 Black moves flagged none.
- Arabic catalog `data/caro-kann/i18n`. Tests: `caro-kann.test.ts` (roles, classification,
  ECO, Nd2/Nc3 transposition, engine checks within half a pawn). Tests that assumed one opening
  now target the Italian card; the setup page shows the opening picker.
- Not covered yet: puzzles (Italian only), the home page and landing texts still speak of the
  Italian Game.
- Batch 2 (2026-12-16, dataVersion 0.2.0): `caro.exchange` (B13, 4.Bd3 Nc6 5.c3 Nf6 6.Bf4 Bg4
  to 10...Qxd6; 6.h3 g6 branch) and its child `caro.panov` (B13/B14, 6...Bb4 7.cxd5 Nxd5 8.Bd2
  Nc6 9.Bd3 O-O; 8.Qc2 and 7.Bd3 dxc4 branches). 13 lines in all. The 7.Bd3 line reaches a
  position the dataset files as Nimzo-Indian (E54), a real transposition named in its endpoint;
  the ECO test therefore compares only B1x codes. Engine: 10 checks, +0.03 to +0.37; audit of 55
  Black moves flagged none.
- Batch 3 (2026-12-16, dataVersion 0.3.0): three children of `caro.advance`, all B12 with the
  Lichess names: Van der Wiel Attack (4.Nc3 e6 5.g4 Bg6 6.Nge2 c5 7.h4 h5 8.Nf4 Bh7 9.Nxh5 Nc6
  10.dxc5 Bxc5 11.Bb5 Qc7, and 7.Be3 Nc6 8.dxc5 Nxe5), Tal Variation (4.h4 h5 5.Bd3 Bxd3 6.Qxd3
  Qa5+ 7.Nd2 e6 8.Nf3 Nh6, and 5.c4 e6 6.Nc3 Ne7 7.Nge2 Nd7), Bayonet Attack (4.g4 Be4 5.f3 Bg6
  6.e6 Qd6 7.exf7+ Bxf7). 18 lines in all. Engine: 15 checks; the Van der Wiel main line is -0.34
  (Black a pawn down but better), claimed only as "enough activity for the pawn"; the others
  +0.03 to +0.37. Audit of 77 Black moves flagged none.
- Batch 4 (2026-12-16, dataVersion 0.4.0), new category `other`: `caro.two-knights` (B11,
  2.Nc3 d5 3.Nf3 Bg4 4.h3 Bxf3; 6.Be2, 6.d4 and 6.d3), `caro.maroczy` (3.f3 e6 4.Nc3 Bb4, and
  4.Be3 dxe4 5.Nd2 exf3), `caro.accelerated-panov` (B10, 2.c4 d5 to 9...O-O, 5.Bb5+, and 4.d4
  joining the Panov). Fundamentals gained 2.Nc3 d5 3.d4 (joins the Classical) and the first
  trap line for the training side's OWN mistake: 4...Nd7 5.Qe2 Ngf6?? 6.Nd6#. Trap lines are
  skipped by the role and ECO tests in caro-kann.test.ts (4...Nd7 reaches B17, Karpov, which
  the repertoire does not play). 28 lines. Engine: 22 checks; 6.d4 in the Two Knights is +0.44
  and is claimed as "White is slightly better, but Black is solid"; audit of 110 Black moves
  flagged none.

## Black openings: fixes before the first one (2026-12-16)

The user plans a Black opening (Caro-Kann). The domain already handled `trainingSide: 'b'`
(roles, training graph, sessions); these places still assumed White and are fixed:
- Training links do not carry the side, and `configFromParams` defaulted to White, so a Black
  opening opened Learn/Practice with `side-not-supported`. It now takes the opening's side
  (`sideOf`, from TrainingPage). The Explorer's "Train this line" and the setup's opening
  picker use the opening's side too.
- The Explorer board turns to the training side.
- `scripts/verify-engine-claims.mjs` verifies every registered opening (or `--opening <id>`),
  writes `data/<id>/engine-checks.json` and audits the training side's moves, with the loss
  measured for the side that played them.
- Line kinds are side-neutral: "Repertoire alternative" / "Opponent alternative" (AR too).
Tests: `black-side.test.ts` (graph roles, Practice and Learn sessions as Black, config) and
`black-side-ui.test.tsx` (explorer orientation and link, Learn from a link), with a test-only
repertoire in `src/tests/helpers/black-opening.ts` (not registered in the app). Still to do with
the content: Arabic catalog, `engine-checks.ts` entry, puzzles for the new opening.

## Sound library: generated files and the Sound Lab (2026-12-16)

Request: an original, premium sound library (moves, captures, castling, check, checkmate, promotion, puzzle
correct/wrong), generated procedurally, normalised, integrated without latency, approved by ear first.

- **Generator** (`npm run sounds:generate`, `scripts/generate-sounds.mjs`, `scripts/sounds/{dsp,library,render}.mjs`):
  modal synthesis. A hit is a dense cloud of about 40 damped wooden modes (constant Q, Rayleigh amplitudes under a
  smooth spectral envelope) driven by a Hertzian contact pulse, plus a short noise grain, early reflections under
  30 ms (no reverb), a high-pass and a soft top. Bars (marimba, wood block), a bell and a drum skin use their own
  partial ratios. Deterministic: same code, byte-identical files. Writes `public/sounds/*.wav` (16-bit mono 48 kHz)
  and `manifest.json`.
- **Loudness**: the loudest 100 ms window of the K-weighted signal (BS.1770 filters; gated integrated loudness is
  meaningless for 60 ms sounds), per-sound targets relative to the move (-26), true peak below -1 dBTP (4x
  oversampled). Files play at gain 1.0: about 2 dB quieter than the old synthesized sounds at 0.8, because the
  capture's peak leaves no more room.
- **Reference**: Lichess's standard Move and Capture (non-free) were downloaded to a scratch folder with the user's
  OK, measured (energy 91 % in 250 Hz to 1 kHz, resonances near 600 and 870 Hz, -27 dB after 15 ms; capture's
  second hit 35 ms later at -9 dB) and deleted. Only those measurements shaped `MOVE_A` and `PIECE_ON_PIECE`.
  Chess.com was a reference by description only.
- **Sound Lab** (`sound-lab/`, dev server only at `/sound-lab/`, not in the build): plays every file with its
  waveform and measurements, A/B options, takes, game-pace tests, the old sounds for comparison, and
  approve/notes per effect saved per manifest version (`cot.soundlab.v<n>`, dev only). Five review rounds.
- **Approved**: move A (6 takes), capture A (3 takes), castling B (2 takes), checkmate, promotion and
  puzzle-correct (round 1), game-over and puzzle-wrong (round 2). Final choices (2026-12-16): check option A,
  and checkmate, promotion, game-over and puzzle-correct exactly as approved (their original move hit). The
  library now defines only these 17 files (331 KB); the unchosen candidates were removed.
- **App**: `SoundName` grew to move, capture, castle, check, promotion, checkmate, game-over, puzzle-correct,
  puzzle-wrong (`soundForMove`: checkmate > other game end > check > promotion > castle > capture > move).
  `src/audio/sound-files.ts` maps each to its files. `synth.ts` preloads and decodes every file in an
  OfflineAudioContext (no gesture needed, so no autoplay warning), picks a random take never repeated twice in
  a row, fades the previous sound out in 8 ms, and falls back to the old synthesized sound (`wood.ts`) while a
  file is not decoded or failed. `useMoveSounds(store, resolve?)` preloads when sound is on and takes an optional
  override; `ChessWorkspace` passes `soundFor`. Puzzles: a correct solver move plays puzzle-correct instead of
  the move sound (`PuzzleSession.takeSoundCue`), a wrong attempt plays puzzle-wrong (PuzzlesPage, mistakes
  counter). `cot.sound` on/off is unchanged.
- Tests: `sound-files.test.ts` (every file exists and is valid 16-bit mono 48 kHz, peak, fallback table, and the
  player in a fake Web Audio: preload, no repeated take, cutting, fallback level), `move-sounds.test.ts`
  (checkmate, stalemate, promotion, promotion with check), `puzzles.test.ts` (sound cue). 81 files, 968 tests pass.
- Browser (dev server, /analysis/free): all 17 files load with 200, e4 / d5 / exd5 played two different move takes
  and a capture from the files, no console errors. Not verified: puzzles in the browser (members-only page; covered
  by unit tests), iOS Safari and Android, and the sound by ear (the user's approvals are the ear test).
- `public/sounds/manifest.json` is only read by the Sound Lab (the app never requests it).

