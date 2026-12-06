# Chess Opening Trainer

Frontend-only chess opening trainer (Italian Game first). Work in progress; see
`IMPLEMENTATION_STATUS.md`.

## Install

```powershell
npm install
```

## Develop

```powershell
npm run dev
```

Open http://localhost:5173. The dev server sends COOP/COEP headers so
`window.crossOriginIsolated` is `true`.

## Checks

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run check   # all of the above
```

(Architecture, engine configuration, adding openings and troubleshooting sections will be
completed in later phases.)
