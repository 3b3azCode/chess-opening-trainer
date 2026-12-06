# Implementation Status

_Last updated: 2026-12-06, end of Phase 2 (Batch 2.6), awaiting user confirmation._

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
| 2     | Layout + functional chessboard         | Done (2.1 to 2.6), awaiting user sign-off  |
| 3     | Stockfish integration                  | Not started (prerequisites listed below)   |
| 4     | Italian Game repertoire + library      | Not started                                |
| 5     | Learn + Practice                       | Not started                                |
| 6     | Analysis                               | Not started                                |
| 7     | Progress + spaced repetition           | Not started                                |
| 8     | Settings + persistence                 | Not started                                |
| 9     | Testing, performance, polish           | Not started                                |

Git history (branch `master`): `9e0c461` Phase 1 + 2.1 + 2.2, `5150b14` 2.3, `fd635f8` 2.4,
`03af9b5` 2.5. Batch 2.6 is uncommitted until the user approves.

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
- Piece wrappers from react-chessboard / dnd-kit are exposed as `button` elements; the board itself
  is not fully keyboard-operable (pieces cannot be moved by keyboard). Revisit in Phase 9.
- `docs/SPEC.md` and `docs/PHASE2_SPEC.md` do not exist yet (original prompts not in the repo).

## Phase 3 prerequisites (Stockfish)

- Not installed. `npm view stockfish` reported 19.0.1 earlier; re-check before installing.
- Verify before installing: full-strength (not Lite) build, NNUE network files and their size,
  Web Worker compatibility with Vite 8 (`worker.format: 'es'` is configured), multithreading
  (needs `crossOriginIsolated`: verified true on dev), GPL obligations (notices + source offer), and
  whether assets go under `public/engine` (COEP: same-origin only).
- Integration points already prepared: `EvalBarPlaceholder` (replace with a real bar),
  `annotations` with owner `'engine'` (best-move arrows via `setAnnotations('engine', ...)`),
  `snapshot.fen` of the displayed position as the analysis input.
- Required behavior: `EngineService` (components never touch the Worker), UCI parsing, cancellation,
  stale-result protection, MultiPV, mate scores, status (Loading/Ready/Analyzing/Error), clear error
  and retry, no silent fallback, the board keeps working without the engine. Defaults: threads 2,
  hash 64 MB, MultiPV 3, depth 16 (deep 22, max 30).

## Installed versions (`npm ls --depth=0`, 2026-12-06)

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

No dependency was added or changed during Phase 2.
