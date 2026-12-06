# CLAUDE.md: Chess Opening Trainer (handoff from web-Claude sessions)

## 0. How to work with me (the user)

- I speak Egyptian Arabic. Explain decisions and results to me in Egyptian Arabic.
  Keep all code, commands, filenames, identifiers and UI text in English.
- Environment: Windows, VS Code, PowerShell. Project root: C:\dev\chess-opening-trainer.
  Node v26.13.1, 12 logical cores, 16 GB RAM.
- Until now I used the free claude.ai web app, so earlier sessions had no filesystem or terminal access.
  You now DO have them. Run commands yourself and read real files, so the old "paste the file for me"
  workflow is no longer needed. Never claim a test/build passed unless you actually ran it.
- Work in small batches. After each batch report real results and wait for my confirmation before the next batch.
- Do not implement features that belong to later phases. Do not restart or restructure Phase 1.
- Do not downgrade/upgrade dependencies unless a verified compatibility problem requires it.
- No backend, no auth, no paid API, no external DB. Everything must run locally.
- A stray `npm install` may have been run in C:\Users\midit (react, zustand, chess.js, etc. appear in
  `npm ls` there). It does not affect this project. Do not touch it unless I ask.

## 1. Product (summary of the original spec)

Frontend-only web app dedicated to chess OPENING TRAINING (not a general chess platform).
First opening: Italian Game (White's perspective), with a scalable architecture for more openings.
Chess.com-inspired dark desktop UI. Full spec to be saved in the repo as docs/SPEC.md (see section 8).

Mandatory stack: React, TypeScript strict, Vite, Tailwind CSS, react-chessboard, chess.js,
full-strength Stockfish WASM (NOT Lite, NO fake evaluations) in a Web Worker via UCI, Zustand,
IndexedDB/LocalStorage, Lucide React, Vitest, Playwright.

Key product rules to keep in mind:

- The opening repertoire system (graph/tree with position-based indexing for transpositions) drives
  training and opponent moves. Stockfish only evaluates/analyzes.
- Repertoire correctness is separate from engine evaluation. A legal, playable move outside the
  repertoire must not be called a mistake just for that.
- Training sessions have explicit endpoints (no automatic full game).
- Do not invent opening names, ECO codes, statistics or popularity percentages. Validate every
  opening line programmatically with chess.js.
- No fake engine evaluations, simulated progress, placeholder buttons or nonfunctional controls
  in finished features.

## 2. Phase plan

1. Foundation, design system, shell: DONE and VERIFIED
2. Layout + functional chessboard: DONE (Batches 2.1 to 2.6), awaiting my sign-off. Details,
   API, real test results and limitations: IMPLEMENTATION_STATUS.md
3. Full-strength Stockfish integration
4. Italian Game repertoire + Opening Library
5. Learn + Practice modes
6. Analysis mode
7. Progress tracking + spaced repetition
8. Settings + persistence (also the theme picker UI)
9. Testing, performance, visual polish (Playwright e2e run, README completion)

## 3. Installed versions (npm ls --depth=0 in project root)

Runtime: react 19.3.1, react-dom 19.3.1, react-router-dom 7.18.7, zustand 5.1.0, chess.js 1.4.0,
react-chessboard 5.12.4, lucide-react 1.88.0.
Dev: typescript 6.0.3, vite 8.4.1, @vitejs/plugin-react 6.3.1, tailwindcss 4.3.5, @tailwindcss/vite 4.3.5,
vitest 5.1.2, jsdom 31.0.1, @testing-library/react 16.3.3, @testing-library/dom 10.4.2,
@testing-library/jest-dom 8.0.0, @playwright/test 1.65.2, eslint 9.39.5, @eslint/js 9.39.5,
typescript-eslint 8.74.0, eslint-plugin-react-hooks 7.1.1, eslint-plugin-react-refresh 0.5.8,
globals 17.15.0, @types/react 19.3.3, @types/react-dom 19.3.0, @types/node 26.6.11.
npm scripts: dev, preview, typecheck, build, lint, test, test:watch, e2e, check.

IMPORTANT: react-chessboard is v5.x. Its API differs from v4 (it is configured through a single
`options` prop). Do NOT use v4 examples. Before writing the board component, read the installed
type declarations in node_modules\react-chessboard (and its README) and follow those.
chess.js 1.4.0 declarations were verified (dist/types/chess.d.ts), see section 5.

## 4. Phase 1: what exists (all verified by me)

Verification results: typecheck PASSED, lint PASSED (zero warnings), tests PASSED (5), build PASSED
(vite 8.4.1), dev server OK at http://localhost:5173, browser capability check 4/4 green
(crossOriginIsolated, SharedArrayBuffer, WebAssembly, Web Workers). Playwright e2e NOT run yet
(browser not installed; deferred to Phase 9).

Config (root): .gitignore, index.html, tsconfig.json (strict, noUncheckedIndexedAccess, noUnusedLocals/
Parameters, verbatimModuleSyntax, isolatedModules, types ["vite/client"], alias @/_ -> src/_),
tsconfig.node.json (vite.config.ts, playwright.config.ts, e2e), vite.config.ts (react + tailwind plugins,
alias, COOP same-origin + COEP require-corp headers on dev :5173 and preview :4173 with strictPort,
worker format es, vitest config: jsdom, setupFiles src/tests/setup.ts, include src/\*_/_.test.{ts,tsx}),
eslint.config.js (flat config, ESLint 9, explicit react-hooks rules), playwright.config.ts,
.vscode/settings.json (css.lint.unknownAtRules = ignore, because VS Code flags Tailwind's @theme).
Docs: PROJECT_PLAN.md, IMPLEMENTATION_STATUS.md, README.md (stub). CLAUDE.md is this file.

Source files:

- src/styles/index.css: Tailwind v4 `@theme` tokens: app #262421, panel #312e2b, sidebar #21201d,
  elevated #3c3935, line #44403b, accent #81b64c, accent-hover #95c65d, board-light #eeeed2,
  board-dark #769656, fg #fff, fg-muted #bababa, fg-subtle #8b8987, success #81b64c, warning #e6a23c,
  danger #e05d55; font Segoe UI system stack. Utilities such as bg-panel, text-fg-muted, border-line.
- src/main.tsx (StrictMode + BrowserRouter), src/app/App.tsx (Routes inside AppLayout; every section
  except Home renders PlaceholderPage), src/app/navigation.ts (NAV_ITEMS: Home, Openings, Learn,
  Practice, Analysis, My Progress, Settings with icon/description/phase), src/app/pages/HomePage.tsx
  (browser capability diagnostic), src/components/layout/AppLayout.tsx + Sidebar.tsx (collapsible),
  src/components/ui/PlaceholderPage.tsx, src/stores/ui.store.ts (Zustand persist, key "cot.ui",
  sidebarCollapsed/toggleSidebar), src/tests/setup.ts (jest-dom + RTL cleanup), navigation.test.ts,
  App.test.tsx, e2e/smoke.spec.ts (written, not run).
- Folder skeleton with .gitkeep: src/{app/pages, components/{board,layout,training,analysis,openings,
  progress,settings,ui}, features/{learn,practice,analysis,progress}, engine, chess,
  openings/data/italian-game, training, stores, hooks, storage, types, utils, styles, tests},
  public/{engine,pieces,sounds}, e2e.

Architectural decisions (also in PROJECT_PLAN.md): manual scaffold; all assets local and system fonts
only (COEP require-corp blocks cross-origin subresources); src/chess must stay framework-free;
engine behind an EngineService (components never touch the Worker); opening data in separate TS/JSON
modules; React Router for sections; Zustand for shared UI state.

## 5. Phase 2: current state

### Batch 2.1 (chess domain layer): files written

New files, no existing file modified:

- src/chess/chess.types.ts: Square/Color/PieceSymbol (re-exported from chess.js), PromotionPiece,
  MoveInput, GameStatus ('ongoing'|'check'|'checkmate'|'stalemate'|'draw'), DrawReason, PositionStatus,
  MoveRecord, LegalMove, CapturedPieces, GameSnapshot, ChessErrorCode, ChessError,
  ChessResult<T> = {ok:true,value}|{ok:false,error}, helpers ok(), fail(), errorMessage().
- src/chess/position.utils.ts: STARTING_FEN, PIECE_VALUES, isSquare, isPromotionPiece, parseFenFields,
  normalizeFen (completes a 4-field FEN with "0 1"), tryCreateChess (validateFen + rejects positions
  where the side NOT to move is in check), materialBalance(fen), computeCaptured(moves,count,isComplete).
- src/chess/notation.utils.ts: toUci, parseUci, sanToUci(fen,san), uciToSan(fen,uci), all position-aware
  and returning ChessResult.
- src/chess/chess.service.ts: class ChessService (see API below).
- src/chess/index.ts: public exports.
- Tests: src/tests/position.utils.test.ts (12), notation.utils.test.ts (15), chess.service.test.ts (39).

### ChessService design

- The TIMELINE (startFen + MoveRecord[] + redoStack + cursor) is the single source of truth. The internal
  chess.js instance only mirrors the LIVE position and is never exposed. Snapshots are frozen, immutable
  and referentially stable until state changes (use with Zustand/useSyncExternalStore).
- Failed operations never change state (rejected moves, invalid FEN/PGN imports are validated on
  temporary instances first).
- cursor = number of plies applied in the DISPLAYED position (0 = start, moves.length = live).
  Navigation only moves the cursor and never deletes moves.
- move() works only on the live position (error NOT_LIVE otherwise) and clears the redo stack.
  undo() removes the latest live move even when viewing history and returns the view to live.
  redo() restores the last undone move.
- Export semantics: getFen() = DISPLAYED position, getLiveFen() = live position,
  exportPgn() = whole live timeline regardless of cursor.
- PGN import supports the main line plus SetUp/FEN headers. Comments/nested variations are not kept
  (chess.js parser behavior with them is not tested).
- Captured pieces come from MoveRecords only (includes en passant). `captured.isComplete` is false
  when the session started from a custom FEN.
- materialBalance is a material count (positive = White ahead), NOT an engine evaluation.

Public API: getSnapshot(), getFen(), getLiveFen(), getLegalMoves(square?), exportPgn(), newGame(),
restart(), loadFen(fen), loadPgn(pgn), move({from,to,promotion?}), undo(), redo(), goTo(index),
goToStart(), goToPrevious(), goToNext(), goToLive().
Error codes: INVALID_FEN, INVALID_PGN, INVALID_NOTATION, INVALID_INDEX, ILLEGAL_MOVE, WRONG_TURN,
PROMOTION_REQUIRED, GAME_OVER, NOT_LIVE, NOTHING_TO_UNDO, NOTHING_TO_REDO.

### Verified chess.js 1.4.0 facts (from the installed d.ts)

`validateFen`, `new Chess(fen)` (throws on invalid), `move({from,to,promotion})` (throws on illegal),
`moves({verbose:true, square})`, `history({verbose:true})` with `Move.before/after/san/lan`,
`loadPgn`, `getHeaders/setHeader`, `findPiece`, `isAttacked`, `isThreefoldRepetition`,
`isDrawByFiftyMoves`, `Move.isEnPassant()/isKingsideCastle()/isQueensideCastle()`. `Move.flags` is
deprecated: do not use it.

### Verification status of Batch 2.1: DONE

typecheck, lint, test (5 files, 71 tests) all PASSED after fixing my test bug (Black castling
queenside was illegal in that PGN; the test now uses `1. O-O-O O-O *`). Confirmed by me.
Lesson learned: double-check castling paths and attacked squares in hand-written test positions.
Do not re-verify 2.1 unless something breaks.

### Phase 2 completion (2.2 to 2.6): DONE

All batches below are implemented and committed batch by batch on `master` (2.6 pending my
approval). Final run: typecheck and lint passed, 12 test files / 190 tests passed (195 after the Cburnett change), build passed,
manual browser checklist passed, all network requests local. Key deviations from the original
batch notes: react-chessboard's internal arrow drawing is disabled and right-drag arrows are
store-owned; the sidebar is icon-only below 1024px. See IMPLEMENTATION_STATUS.md before Phase 3.

### Phase 2 batch scope (original notes, kept for reference)

- 2.2: Zustand chess store (src/stores/chess.store.ts) as a presentation/interaction bridge (snapshot,
  selected square, legal destinations, pending promotion, orientation, annotations, history cursor,
  user-facing errors). It must not duplicate chess rules. Keep ui.store.ts and its "cot.ui" key untouched.
  Do not persist chess state. Also the theme registry and the modern piece set (section 6).
- 2.3: Interactive board with react-chessboard v5 (verify the installed API first): drag-and-drop,
  click-to-move, legal-move dots and capture rings, selected/last-move/check highlighting, promotion
  dialog (Q/R/B/N, keyboard accessible, cancel restores position), flip, coordinates, arrows (right-drag
  if supported; green/red/yellow-orange/blue), annotation ownership designed so future hint/engine
  arrows can coexist. The board must never become the rules authority. Rejected drops snap back.
- 2.4: Workspace layout: reuse AppLayout and Sidebar. Reusable ChessWorkspace, exposed through the
  /practice route as a clearly labeled "free movement board preview" (not training). Three zones
  (sidebar, big square board, right panel), player info (neutral "White"/"Black", no fake opponent or
  Elo), captured pieces (local SVGs, material difference), inactive evaluation bar placeholder with no
  fake numbers, responsive at 1920x1080, 1440x900, 1366x768, 1280x720, 768, 390 widths, no horizontal
  overflow, board stays square and large.
- 2.5: Right panel (header "Chess Workspace / Free Movement", status, SAN move list with correct
  numbers incl. custom start and Black-first, clickable, auto-scroll), controls (first/prev/next/last,
  undo, redo, restart, new game, flip, clear annotations; Lucide icons, aria labels, disabled states),
  FEN/PGN IO component (validate, copy, clipboard failure handling), keyboard shortcuts (Left/Right/
  Home/End/F, not while typing in inputs, no duplicate listeners under StrictMode, clean up).
- 2.6: Complete tests (store tests, MoveHistory and PromotionDialog component tests; avoid brittle
  react-chessboard DOM tests; document drag-and-drop limits in jsdom), manual browser checklist,
  update IMPLEMENTATION_STATUS.md (include API, decisions, asset licenses, real results, limitations,
  Phase 3 prerequisites), update README if needed, Phase 3 handoff.
  Final Phase 2 verification: typecheck, lint, test, build, dev server and a manual checklist (board
  interaction, castling both sides, en passant, promotions, mate/stalemate, history/undo/redo, FEN/PGN
  round trip, layouts, no console errors, no external network requests). Playwright stays deferred unless
  I agree otherwise.

## 6. Amendment: modern pieces and theme architecture (overrides the earlier piece requirements)

UPDATE 2026-12-06 (my decision, overrides the piece-style rules below): the default piece theme is
now Cburnett (Lichess default), from lichess-org/lila public/piece/cburnett under GPLv2+, in
public/pieces/cburnett. Chessnut stays registered as "modern". Still: nothing from Chess.com.

- Do NOT use Cburnett-style classic pieces, Unicode symbols or emoji pieces.
- Default piece style: modern, clean, Neo/Space-inspired (smooth geometric silhouettes, strong piece
  distinction, balanced weight, good readability at all sizes, clear white/black contrast, scalable SVG).
- Do NOT use or scrape Chess.com assets or CDN. Find a properly licensed modern alternative. If none is
  suitable, create an original, visually consistent SVG set. Verify the real license before downloading;
  do not invent URLs or license text. Beware that some modern piece sets are GPL and may impose
  obligations on this project: tell me before using one.
- Assets: public/pieces/modern/{wK,wQ,wR,wB,wN,wP,bK,bQ,bR,bB,bN,bP}.svg, local only. Validate that
  downloaded files are real SVGs (not HTML error pages). Document licenses in
  public/pieces/modern/LICENSE.txt and THIRD_PARTY_NOTICES.md. Use Windows-compatible download commands.
- Theme registry (lightweight, strongly typed, separate from chess logic, e.g. src/themes/):
  piece themes {id, displayName, assetBasePath, piece asset mapping, license/attribution};
  board themes {id, displayName, light, dark, selected, last-move, legal-move indicator, check colors}.
  Implement ONE complete piece theme (modern) and the existing green board theme. No placeholder themes.
  ALL piece rendering (board, captured pieces, promotion dialog, future previews and analysis) must
  consume the same active piece theme; no hardcoded asset paths scattered around.
- Theme selection UI, extra themes, previews, custom colors and persistence are deferred to Phase 8.
- Board square colors must stay compatible with the existing tokens (board-light #eeeed2,
  board-dark #769656) and highlight composition needs defined precedence.

## 7. Later phases: key notes

- Phase 3 Stockfish: NOT installed or verified. `npm view stockfish version` reported 19.0.1 (dist-tags:
  latest 19.0.1). Must verify the full-strength build, NNUE assets, worker compatibility, multithreading,
  and licensing (GPL notices and source info) before installing. No Stockfish Lite, no silent fallback,
  clear error + retry if it fails; opening training must still work without the engine. Engine behind
  EngineService, UCI parsing, cancellation, stale-result protection, MultiPV, mate scores, status
  indicator (Loading/Ready/Analyzing/Error). Defaults: threads 2, hash 64 MB, MultiPV 3, depth 16
  (deep 22, max 30). COOP/COEP is already configured and verified working in the browser.
- Phase 4+: repertoire data in TS/JSON under src/openings/data/italian-game with seven modules
  (Fundamentals, Giuoco Piano, Giuoco Pianissimo, Two Knights, Fried Liver, Evans Gambit, other
  responses such as Hungarian and Blackburne Shilling). Use only reputable references/licensed datasets
  (e.g. lichess chess-openings); never invent theory.

## 8. Open items

1. STILL OPEN: create docs/SPEC.md and docs/PHASE2_SPEC.md from the two original prompts (I will
   paste them or point you to them) so the full requirements live in the repo.
2. Next phase after my sign-off: Phase 3 (Stockfish). Start with the verification list in
   IMPLEMENTATION_STATUS.md ("Phase 3 prerequisites") and report before installing anything.
