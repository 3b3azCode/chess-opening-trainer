# Chess Opening Trainer

Frontend-only chess opening trainer (Italian Game first). Everything runs locally: no backend,
no accounts, no remote assets. Work in progress; see `IMPLEMENTATION_STATUS.md` for the current
phase, real test results and known limitations.

## Install

```powershell
npm install
```

## Develop

```powershell
npm run dev
```

Open http://localhost:5173. The dev server sends COOP/COEP headers so
`window.crossOriginIsolated` is `true` (needed later for multithreaded Stockfish).

## What works today (Phase 2)

- **Practice** (`/practice`): a free movement board preview. It is not a training mode yet: moves
  are not checked against any opening and nothing is recorded.
  - Move by clicking (legal moves are shown) or by drag and drop. Illegal drops snap back.
  - Promotion picker (mouse or keyboard: arrows, Enter, Q / R / B / N, Escape cancels).
  - Right-drag to draw arrows (plain green, Shift red, Ctrl orange, Alt blue); right-click a square
    to mark it; left click clears them.
  - Move list, undo / redo, restart, new game, flip, FEN / PGN import and export.
  - Keyboard: Left / Right (previous / next move), Home / End (first / last move), F (flip).

## Checks

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run check   # all of the above
```

Playwright end-to-end tests exist (`e2e/`) but are deferred to Phase 9.

## Project layout

```
src/chess        framework-free rules layer (ChessService, FEN / notation utilities)
src/stores       Zustand stores (chess interaction store, UI store)
src/themes       piece and board themes, highlight precedence
src/components   board, workspace, layout, analysis, ui
src/hooks        board sizing, keyboard shortcuts, active themes
public/pieces    local piece images (see licenses below)
```

## Third-party assets

Piece images: Cburnett by Colin M.L. Burnett (default, GPLv2+, from lichess-org/lila) and Chessnut
by Alexis Luengas (Apache License 2.0), both unmodified. See
`THIRD_PARTY_NOTICES.md` and `public/pieces/<theme>/LICENSE.txt`.

(Engine configuration, adding openings and troubleshooting sections will be completed in later
phases.)
