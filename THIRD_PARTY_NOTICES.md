# Third-Party Notices

This project bundles the following third-party assets. Each is served locally
(no CDN or remote loading).

## Cburnett chess pieces

- Used as: the default "cburnett" piece theme, `public/pieces/cburnett/*.svg`
- Author: Colin M.L. Burnett (Wikimedia user "Cburnett",
  https://en.wikipedia.org/wiki/User:Cburnett)
- Source: lichess-org/lila, `public/piece/cburnett`
  (https://github.com/lichess-org/lila/tree/master/public/piece/cburnett,
  revision `5b44d719ec5913dd62aa965f4b8d21e60a00c2c1`)
- License: GNU General Public License, version 2 or any later version (GPLv2+),
  as listed for `public/piece/cburnett` in
  https://github.com/lichess-org/lila/blob/master/COPYING.md.
  Full text: `public/pieces/cburnett/LICENSE.txt`
- Note: the original artwork on Wikimedia Commons (Category:SVG chess pieces)
  is also offered under GFDL, BSD and CC BY-SA 3.0. This project uses the lila
  copies under GPLv2+.
- Modifications: none (files are included as published; the SVG files are
  their own source form)

## Chessnut chess pieces

- Used as: the alternative "modern" piece theme, `public/pieces/modern/*.svg`
- Author: Alexis Luengas
- Copyright: Copyright 2015 Alexis Luengas
- Source: https://github.com/LexLuengas/chessnut-pieces
  (revision `2b8eaf14a31edad7e9deb53b1473e1d4857868a9`)
- License: Apache License 2.0. Full text: `public/pieces/modern/LICENSE.txt`
- Modifications: none (files are included as published)

## Stockfish 19 (chess engine)

- Used as: the analysis engine, `public/engine/stockfish/` (copied from the npm package at
  install/dev/build time by `scripts/prepare-engine.mjs`; not committed to this repository)
- Engine: Stockfish 19 by the Stockfish developers (see the AUTHORS file upstream),
  https://github.com/official-stockfish/Stockfish, commit
  `edb0d9db6731067ec50ce619ff372b463bc4dd5d`. NNUE network `nn-1a298aa575a0.nnue`, embedded in the
  WASM files.
- WASM build: stockfish.js 19.0.1 by Nathan Rugg, https://github.com/nmrugg/stockfish.js
  (npm package `stockfish@19.0.1`). Files used unmodified: `stockfish-19.js`, `stockfish-19.wasm`,
  `stockfish-19-single.js`, `stockfish-19-single.wasm` (SHA-256 values in
  `scripts/prepare-engine.mjs`).
- License: GNU General Public License v3 (the engine; the npm package is GPL-3.0 because it
  contains the engine, and its non-engine code is MIT). Full text: `Copying.txt`, shipped next to
  the binaries (`public/engine/stockfish/Copying.txt`, and `dist/engine/stockfish/Copying.txt` in
  builds).
- Source code: the corresponding source is available from the two repositories above (Stockfish
  commit listed above; stockfish.js release v19.0.1).
