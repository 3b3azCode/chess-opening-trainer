# Chess Opening Trainer: Project Plan

Web app for learning, practicing and mastering chess openings. Runs fully in the browser; optional
accounts (Supabase) sync progress.
First opening: the Italian Game (White's perspective). Full spec lives in the original
project specification (keep a copy in the repo as `SPEC.md` if desired).

## Stack

React · TypeScript (strict) · Vite · Tailwind CSS v4 · react-chessboard · chess.js ·
full-strength Stockfish WASM (Web Worker, UCI) · Zustand · IndexedDB/LocalStorage ·
Lucide React · Vitest · Playwright · React Router · Supabase (Auth + PostgreSQL, optional; accounts
and sync only) · Vercel (static hosting, https://chess-opening-trainer-five.vercel.app, deploys on
every push to `main`). Licence GPLv3.

## Architectural decisions

| #   | Decision                                                                          | Reason                                                                           |
| --- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1   | Manual project scaffold (no `create-vite` prompts)                                | Deterministic, scriptable on Windows                                             |
| 2   | Tailwind v4 via `@tailwindcss/vite`; tokens in `@theme` in `src/styles/index.css` | Single source of truth for the palette; tokens are also CSS variables            |
| 3   | COOP `same-origin` + COEP `require-corp` on dev and preview servers               | Needed for SharedArrayBuffer / multithreaded Stockfish. All assets must be local |
| 4   | System font stack, no web fonts                                                   | Avoids cross-origin requests that COEP would block                               |
| 5   | React Router for sections; Zustand for shared UI state                            | Simple, predictable                                                              |
| 6   | Path alias `@/` → `src/`                                                          | Cleaner imports                                                                  |
| 7   | Two tsconfigs: app (`tsconfig.json`) and tooling (`tsconfig.node.json`)           | Different environments (DOM vs Node)                                             |
| 8   | Opening data kept as TypeScript/JSON modules under `src/openings/data/`           | Content separate from logic                                                      |
| 9   | Chess rules layer (`src/chess`) has no React imports                              | Keeps one authoritative game state, testable in isolation                        |
| 10  | Engine behind `EngineService`; components never touch the Worker                  | Cancellation, stale-result protection, testability                               |
| 11  | Chess store is an interaction bridge only; `ChessService` stays the rules authority | No duplicated rules, failed actions never change state                           |
| 12  | Theme registry in `src/themes`; all piece images resolve through it              | One active piece theme everywhere, chosen in Settings                            |
| 13  | Board annotations are store-owned and tagged with an owner (user / hint / engine) | Future hint and engine arrows coexist with user drawings                         |
| 14  | Board size computed in JS from the stage (ResizeObserver)                         | Square, large board without page scroll on wide screens                          |
| 15  | Full Stockfish 19 (stockfish.js 19.0.1) copied from npm by a hash-checked script  | Reproducible and local, no binaries in git; never Lite or ASM                    |
| 16  | Engine worker started from a same-origin Blob URL                                 | Nested pthread workers from network URLs fail in some Chromium shells            |
| 17  | Engine store follows the chess store; its arrows use owner "engine"              | Displayed position only, stale results dropped, user drawings untouched          |
| 18  | Repertoire graph derived from authored lines, keyed by canonical position keys     | Transpositions share nodes; content stays simple numbered SAN                    |
| 19  | Classification (lichess names/ECO) separate from the curated repertoire          | A named position is not automatically a supported one                            |
| 20  | Move roles are contextual (per variation); main track has one primary per position | No global "good/bad" labels; coherent repertoire for training                    |
| 21  | Engine claims verified offline by a Node script, results recorded with metadata   | No fake or live-computed evaluations in content; reproducible                    |
| 22  | Domain files use relative `.ts` imports (type-only `@/` imports)                  | Node scripts (validation, engine checks) import the same data directly           |
| 23  | Training sessions own their own `ChessService`; the board store routes moves through `TrainingSession.attemptMove` | Rejected attempts never enter the timeline; the session is the progression authority |
| 24  | Two classification dimensions: repertoire verdict (correctness) and engine quality (feedback) | A legal move outside the repertoire is not a chess mistake; Stockfish never decides correctness |
| 25  | Engine work outside free analysis takes an explicit lease of the single engine worker | One worker, clear ownership, no answer leakage from background analysis           |
| 26  | Training configuration lives in the URL (`run=1` starts it)                       | Library buttons and reloads reproduce a session                                  |
| 27  | Supabase only for accounts and sync; guest mode needs no configuration; RLS on every table | Keeps the app local-first; only the publishable key reaches the frontend |
| 28  | Game Review runs parallel single-thread engines with fixed settings (algorithm v5) | Faster and repeatable results; calibrated on Chess.com                           |
| 29  | Puzzle data shipped as a local module from the Lichess puzzle database (CC0)       | No network or API at runtime; content validated with chess.js                    |
| 30  | Checkmate/check marks computed in `src/chess/mate.ts`, drawn by the board          | One logic for every board; visuals replaceable without touching the rules        |

## Folder architecture

```
src/
  app/            App shell, routes, navigation, pages
  components/     board, workspace, layout, training, analysis, openings, progress, settings, ui
  features/       account, admin, home, landing, play, progress, puzzles, review, settings, training
  review/ games/  game review pipeline, Chess.com / Lichess import
  progress/       mastery, spaced repetition, queues
  puzzles/        puzzle data, session, goals, progress (framework-free)
  cloud/          Supabase ports, sync, guest data import
  play/ i18n/ audio/ backdrop/
  engine/         engine.service.ts, engine.transport.ts, uci.parser.ts, score.ts, engine.types.ts
  chess/          chess.service.ts, position.utils.ts, notation.utils.ts
  openings/       repertoire services/types, matcher, data/italian-game/
  training/       training state machine, move validator, opponent strategy, mastery, repetition
  themes/         piece + board themes, highlight precedence
  stores/  hooks/  storage/  types/  utils/  styles/  tests/
public/           engine/ pieces/ sounds/
e2e/              Playwright tests
```

## Phases

1. Foundation, design system, shell (done)
2. Layout and functional chessboard (done)
3. Full-strength Stockfish integration (done)
4. Italian Game repertoire and opening library (done)
5. Learn and Practice modes, move classification (done)
6. Game Review, always-on Stockfish, alternative variations, Play vs Computer (done)
7. Progress tracking and spaced repetition (done)
   - 7.5 Accounts and cloud sync with Supabase (done; amends "no backend", see CLAUDE.md section 0)
   - 7.6 Public landing page and onboarding (done)
8. Settings and persistence (done)
9. Testing, performance, visual refinement, documentation (done)
10. Admin dashboard (done)
11. After Phase 10, at the user's request (done, live): Game Review algorithms v3 to v5, Vercel
    hosting, colour system (60/30/10), landing polish, Puzzles (P1 data, P2 page).

## Open work

- **Checkmate animation: complete redesign needed.** The current effect (a soft red glow along the
  mating line, the mated king tinted red and trembling, emerald glow on the winner; a plain check
  shows the line for about two seconds) is visually unsatisfactory to the user after several
  iterations. Redesign the visuals from scratch when the user asks; keep the logic in
  `src/chess/mate.ts` and its tests. Details and rejected ideas: IMPLEMENTATION_STATUS.md
  "Current state" and "Known issues".
- Puzzle results are stored on the device only (`cot.puzzles`), not synced to the cloud yet.
- `docs/SPEC.md` and `docs/PHASE2_SPEC.md` still missing (original prompts not in the repo).

## Future roadmap (not scheduled, not implemented)

- **Play vs Human (multiplayer).** Play a game against another person, then open it in Game Review
  like a computer game. Open questions to settle before any work starts, because the project rules
  forbid a backend, auth, paid APIs and an external database:
  - Transport: same-device "pass and play" needs nothing new; remote play would need peer-to-peer
    (e.g. WebRTC with a manual offer/answer exchange) or a decision to relax the no-backend rule.
  - Fair play: the Coach and live analysis must stay off during a human game.
  - Clocks, draw offers, takeback requests, reconnection and game saving.
  Nothing in the code depends on this yet; the Play vs Computer store is single-player by design.
