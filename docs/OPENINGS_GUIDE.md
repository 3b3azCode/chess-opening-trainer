# Developer guide: opening repertoires

How opening content is modelled, added, validated and verified. Code: `src/openings/`.
Content: `src/openings/data/<opening>/`.

## 1. Concepts

- **Classification vs repertoire.** Names and ECO codes come from the lichess
  chess-openings dataset (`src/openings/classification/`, CC0). A named position is not
  automatically part of the repertoire. The **repertoire** is the curated, validated content
  in `data/`.
- **Position key** (`position-key.ts`): piece placement + side to move + castling rights +
  en passant square (only when an en passant capture is legal). Move counters are ignored, so
  transpositions share one key. These keys are unrelated to engine cache keys.
- **Graph** (`repertoire.graph.ts`): every line is replayed with chess.js. Positions become
  nodes and moves become edges (`${fromKey}|${uci}`). The graph is derived; you never edit it.
- **Approach**: positions before the opening's root (`rootMoves`, e.g. before 3.Bc4). They
  exist only because lines start from the initial position.

## 2. Data model (authoring)

```
OpeningDefinition   id, name, rootMoves, trainingSide, eco[], categories[], sources[], dataVersion, variations[]
VariationDefinition id, parentId, name, eco?, classificationName?, category, track, startMoves,
                    alternativeStarts?, description, difficulty, styles, themes, lines[]
LineDefinition      id, name, kind, moves, roles?, notes?, endpoint, engineChecks?, sources?
```

- `moves`: numbered SAN from the initial position, e.g. `1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3`.
  SAN must be exactly what chess.js produces (`Nf3`, not `Ngf3`; `O-O`; `+`/`#` included).
- `kind`: `principal` (the teaching line), `alternative` (another choice of the training side),
  `opponent-branch` (another opponent reply), `trap` (a mistake and its punishment).
- `track`: `main` (the coherent repertoire: at most one primary move of the training side per
  position across all main-track variations) or `aggressive` (optional sharper choices).
- **Roles** (`primary`, `alternative`, `opponent`, `illustrative`, `mistake`, `refutation`) are
  per variation and per move, never a global verdict. Defaults:
  - opponent moves: `opponent`
  - training-side moves (`trainingSide`) in principal and opponent-branch lines: `primary`
  - in alternative lines: the first new training-side move is `alternative`, later ones `primary`
  - in trap lines: `illustrative`
  Override with `roles: { '5...Nxe5': 'mistake', '7.Qh5': 'refutation' }`.
- **Notes** are keyed by move label (`'4.c3'`, `'4...Nf6'`): `text` (required), `plan`,
  `threat`, `warning`, `motifs`, `arrows` (`'e2e4'`, `'e2e4:red'`), `squares` (`'f7:orange'`).
  Colors: green (default), red, orange, blue. Write original text, specific to the position.
- **Endpoints** are required on every line: `strategic-goal`, `tactical-result`,
  `outside-repertoire`, `transposition` (with `transposesTo: '<variation id>'`) or
  `theory-limit`.

## 3. Adding an opening

1. Create `src/openings/data/<opening-id>/` with one file per module, each exporting
   `const x: VariationDefinition = { ... }` (use the annotation, not `satisfies`).
2. Create `index.ts` exporting `const <name>: OpeningDefinition` (metadata, categories,
   sources, `dataVersion`, the list of variations).
3. Register it in `repertoire.registry.ts` (`OPENING_DEFINITIONS`).
4. Domain files must stay Node-compatible: relative `.ts` imports for values, only
   `import type` from `@/...`. This lets the Node scripts import the data directly.
5. Run `npm run validate:openings`, then `npm run openings:verify-engine -- --opening <id>`
   (section 7) and add its `engine-checks.json` to `FILES` in `src/openings/engine-checks.ts`.

**An opening played as Black** (`trainingSide: 'b'`): lines still start from the initial position,
so White's first moves are opponent moves and the trainee starts with Black's reply. The explorer,
Learn and Practice show the board from Black's side and take the side from the opening (training
links do not carry it). Tested with a small test-only Black repertoire
(`src/tests/helpers/black-opening.ts`, `black-side.test.ts`, `black-side-ui.test.tsx`).

## 4. Adding a variation, a branch, an endpoint, annotations

- **Variation**: add a `VariationDefinition` with a unique `id`, its `parentId` (or `null`),
  a `category` declared in the opening, and `startMoves` (its defining position). If the
  position has a lichess name, set `eco` and `classificationName` to the dataset's exact
  values; a test checks them. A grouping variation may have no lines (its children have them).
- **Other move orders**: list them in `alternativeStarts`; lines may start with any of them.
- **Branch**: add a line whose `moves` start with the variation start and diverge where the
  branch begins. Shared moves are merged in the graph automatically.
- **Transposition**: end the line with `endpoint: { kind: 'transposition', transposesTo: id }`.
  The validator checks that the end position really belongs to the target variation.
- **Annotations**: add `notes` entries keyed by the move label; arrows and squares appear on the
  explorer board (owner "hint", so user drawings stay).

- **Translations**: every text you add or change (names, descriptions, line names, endpoints,
  note fields, motifs, engine claims) needs its entry in the opening's Arabic catalog
  (`data/<opening>/i18n/*.ar.ts`). Keys come from `collectContentStrings`
  (`src/openings/content-keys.ts`): for example `line.<lineId>.name` and
  `note.<lineId>.<label>.text`. `src/tests/i18n.test.ts` fails on a missing or extra key, on an
  entry that is not Arabic, and on a SAN move of the English text missing from the translation.
  Keep SAN in Latin letters.

## 5. Sources and claims

- Every name, ECO code, historical fact and evaluation needs a source. Names/ECO: the lichess
  dataset. Facts: the sources in `OpeningDefinition.sources` (Wikipedia is used for
  cross-checking facts only; no text is copied).
- Evaluative claims ("White wins a pawn", "Black is better") must be backed by an
  `engineChecks` entry or be obviously true from material. Never invent statistics or
  popularity numbers.

## 6. Validation (`npm run validate:openings`)

Runs `src/tests/opening-*.test.ts`. `buildRepertoireGraph` reports, among others:
illegal moves, non-canonical SAN, wrong move numbers, lines that do not start at their
variation, unknown parents / categories / sources, parent cycles, inconsistent roles, two
primary moves for one position (per variation, and across main-track variations), notes or
roles for moves not in the line, invalid arrows/squares, transposition endpoints that miss
their target, repeated positions inside a line, orphan positions. The tests also check
classification names and ECO codes against the dataset and that every engine check has a
recorded result for the exact position.

The registry throws `RepertoireValidationError` if an opening has issues, so broken content
can never reach the UI.

## 7. Engine verification (`npm run openings:verify-engine`)

`scripts/verify-engine-claims.mjs` loads the full-strength single-threaded Stockfish build
from the `stockfish` npm package (never the lite build) in Node and:

1. analyses the position after each `engineChecks` label (default depth 20) and writes the
   score (White's point of view), best move, PV, engine name and NNUE network to
   `data/<opening>/engine-checks.json`;
2. audits every repertoire move of the training side (`primary`/`alternative`) against the
   engine's best move at depth 14 and lists moves that lose more than 60 centipawns for the
   side that played them.

Without options it verifies every registered opening in turn. Options: `--opening <id>`,
`--depth 22`, `--audit-depth 16`, `--no-audit`. A full run takes about 2 minutes on
12 cores (single thread). Re-run it after changing any line, then update notes whose claims
the engine contradicts. The app only displays these recorded results; it never runs the
engine for them and never shows a number that was not recorded.

## 8. Classification dataset (`npm run openings:import-classification`)

`scripts/import-lichess-openings.mjs` downloads `a.tsv`–`e.tsv` of lichess-org/chess-openings
at a pinned commit (or reads them from a local folder given as an argument), replays every
row with chess.js and writes `src/openings/classification/lichess-openings.json`. The app
loads it lazily as its own chunk. To update it, change the pinned commit in the script and
re-run; the tests will flag any `classificationName` that changed.
