# Chess Opening Trainer

A free chess opening trainer, and that is the point: no subscription, no paywall, no ads, and the
source is open (GPLv3). Learn openings line by line, practise them from memory, solve puzzles from
real games, play against Stockfish and review your own games. Openings so far: the Italian Game
(White) and the Caro-Kann Defense (Black), with more to come. English and Arabic (right to left),
dark and light, desktop and phone.

Everything runs in the browser, full-strength Stockfish 19 included. Accounts are optional: without
configuration the app is a local guest app; with a Supabase project it syncs across devices.

## Quick start

Needs a current browser and Node.js 26 (tested); 22.22.2+ and 24.15+ satisfy the packages too.

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:5173. `npm install` also copies the engine files (about 200 MB, two builds) from
the `stockfish` package into `public/engine/stockfish/` and checks their SHA-256 hashes.

## What you can do

| Section | Address | What it does |
| --- | --- | --- |
| Openings | `/openings` | Library: 14 Italian Game variations, 59 validated lines, with plans, traps and sources. The explorer shows each line move by move with notes and recorded engine checks. |
| Learn | `/learn` | Guided lesson: the recommended move, why it is played, the opponent's idea and the alternatives. |
| Practice | `/practice` | Find the moves yourself. Guided practice (hints, retry, reveal) or a drill without help; one variation, a group or everything mixed. Smart practice and mistake review use your saved progress. |
| Play | `/play` | A full game against Stockfish at five strengths, with an optional coach, then a review. |
| Analysis | `/analysis` | Import your last games from Chess.com or Lichess, paste a PGN or open a file. Stockfish reviews every move: accuracy, move quality, key moments, graph. |
| Free board | `/analysis/free` | Any position, variations, live engine lines, FEN and PGN in and out. |
| My Progress | `/progress` | Mastery, spaced-repetition reviews, streak, charts, what to train next. |
| Settings | `/settings` | Board, pieces, arrows, language, theme, sound, engine, and export, import or deletion of your progress. |

How moves are judged: whether a move is **correct** comes only from the repertoire. Engine quality
(best, good, mistake...) is shown separately, so a legal move outside the repertoire is never called a
mistake just for that. Evaluations always come from a real Stockfish run. Methods and sources:
`IMPLEMENTATION_STATUS.md`, "Game Review overhaul".

Keyboard: Left / Right (previous / next move), Home / End (first / last), F (flip), Ctrl+K (search).
Right-click a square for a circle, right-drag for an arrow (Shift red, Ctrl orange, Alt blue).

## Accounts and sync (optional)

Copy `.env.example` to `.env.local`, fill in the two public Supabase values and restart. The steps,
including the database migrations, are in `docs/SUPABASE_SETUP.md`.

- With accounts on, visitors see a landing page and must sign in. Without, the app opens directly.
- Progress, settings, usernames and reviewed games are synced. Engine settings stay on the device.
- Daily usage numbers of signed-in accounts are recorded for the site admin (no contents).
- Never put a secret key (`sb_secret_...`, `service_role`) in a `VITE_` variable: it would be public.

## Where your data is

In this browser only (localStorage and IndexedDB), plus your own Supabase project when signed in.
Clearing the site's data deletes guest progress; use Settings > Training progress > Export first.
The only other services contacted are the public Chess.com and Lichess APIs, when you import games.

## Build and host

```powershell
npm run build
```

```powershell
npm run preview
```

The site is in `dist/` (preview: http://localhost:4173). Any static host works if it:

1. sends these headers on every response, otherwise Stockfish falls back to one thread:
   `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`;
2. uses HTTPS;
3. answers unknown paths with `index.html` (the app does its own routing);
4. serves `.wasm` as `application/wasm` and accepts files of about 99 MB (some free hosts do not).

With accounts, also add the site's address to the Supabase redirect URLs.

### Vercel

`vercel.json` holds the build command, the headers and the single-page routing. Deploy through a Git
repository: the engine files are created during the build, and an upload from this computer would pass the
free plan's 100 MB source limit.

1. Push the project to a GitHub repository, then on Vercel: Add New > Project > Import that repository.
2. Under Environment Variables add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (the same public
   values as `.env.local`, never a secret key). Without them the site is a guest app. Changing them later
   needs a new deployment.
3. Deploy. In Supabase > Authentication > URL Configuration, set the Site URL to the new address and add
   `https://<project>.vercel.app/**` to the Redirect URLs.

Every push to the production branch updates the site. The free plan is for non-commercial use and includes
100 GB of transfer a month; a first engine start downloads up to 99 MB.

## Checks

```powershell
npm run check
```

Runs the type check, lint, unit tests and build. The database rules are tested on a real PostgreSQL
(PGlite), without Docker or network. The browser tests need a one-time download:

```powershell
npx playwright install chromium --only-shell
```

```powershell
npm run e2e
```

They use two builds of their own (ports 4174 and 4175), the real engine and mocked services. They never
touch the dev server or `.env.local`.

## Opening content

Data lives in `src/openings/data/`; `docs/OPENINGS_GUIDE.md` explains how to add openings, variations
and notes. Every line is replayed with chess.js, and evaluations in the notes come from recorded runs.

```powershell
npm run validate:openings
```

`npm run openings:verify-engine` repeats the recorded Stockfish checks (about 2 minutes) and rewrites
their file. `npm run openings:import-classification` re-imports the Lichess names and ECO codes.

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

## Troubleshooting

| Problem | What to do |
| --- | --- |
| "Port 5173 is already in use" | The dev server is already running in another terminal. Use it, or stop it there. |
| "Engine WASM ... is missing" | Run `npm run engine:prepare`, then click Retry. The board works without the engine. |
| The engine panel says single-threaded | The page is not cross-origin isolated: the two headers above are missing, or it is opened over plain HTTP from another machine. |
| The first engine start is slow | It downloads about 99 MB once; the browser keeps it afterwards. |
| The computer gets hot or slow | Lower threads or depth in Settings > Stockfish engine. |
| `.env.local` has no effect | Restart `npm run dev`. A wrong or secret key is refused and the app stays in guest mode. |
| The email link does not sign me in | Open it in the same browser that asked for it, and check the redirect URLs. |
| Chess.com or Lichess import fails | Check the username; the services also limit requests, so wait a minute. Pasting a PGN always works. |
| The opening animation does not show | It plays once per browser. Use a private window to see it again. |

## Known limits

- Moving a piece by keyboard works but is slow: Tab to it, Enter, arrow keys (a small step each, about
  three per square on a large board), Enter.
- PGN import keeps the main line; comments and variations are dropped.
- Automated browser tests cover Chromium only.

## Project layout

```
src/chess        rules layer on chess.js, move tree (no React)
src/engine       Stockfish service, scheduler, UCI parser (no React)
src/openings     repertoire graph, recognition, opening data (no React)
src/training     training sessions, hints, move classification
src/review       game review pipeline; src/games: Chess.com and Lichess import
src/progress     mastery, spaced repetition, queues
src/cloud        accounts and sync (Supabase); supabase/: database migrations
src/features     page-level features; src/components: shared UI; src/app: routes
src/stores       Zustand stores; src/storage: local persistence
src/i18n         English and Arabic texts
e2e              browser tests
```

`PROJECT_PLAN.md` lists the design decisions, `IMPLEMENTATION_STATUS.md` the details, real test results
and limits of every phase.

## Third-party work

Stockfish 19 (GPLv3), Cburnett pieces (GPLv2+), Chessnut pieces (Apache 2.0),
"A Beautiful Game" 3D pieces (CC BY 4.0), opening names from lichess-org/chess-openings (CC0). Sources
and terms: `THIRD_PARTY_NOTICES.md`; licence texts of bundled packages: `dist/THIRD_PARTY_LICENSES.md`.

## Licence

Copyright (C) 2026 Ahmed Sayed Abdelazeem. This project is free software under the GNU General Public License,
version 3 (`LICENSE`), without any warranty. Third-party parts keep their own licences, listed above.

If you host the site for others, also give them its source code (for example a link to the repository),
including any changes you made: visitors receive a copy of the program in their browser.
