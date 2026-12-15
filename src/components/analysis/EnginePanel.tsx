import { Cpu, RefreshCw, RotateCcw, Square as StopIcon } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { formatScore } from '@/engine'
import type { CandidateLine } from '@/engine'
import { useI18n } from '@/i18n'
import type { Messages } from '@/i18n'
import type { EngineStore } from '@/stores/engine.store'

interface EnginePanelProps {
  engine: StoreApi<EngineStore>
}

function statusText(m: Messages): Record<string, string> {
  return {
    idle: m.engine.statusIdle,
    loading: m.engine.statusLoading,
    ready: m.engine.statusReady,
    analyzing: m.engine.statusAnalyzing,
    error: m.engine.statusError,
    disposed: m.engine.statusStopped,
  }
}

const PV_PREVIEW = 10

const ICON_BUTTON =
  'grid size-7 shrink-0 place-items-center rounded-sm text-fg-muted transition-colors hover:bg-elevated hover:text-fg disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent max-lg:size-10'

/** Compact engine section: status, controls and up to three candidate lines (real Stockfish output). */
export function EnginePanel({ engine }: EnginePanelProps) {
  const { m } = useI18n()
  const state = useStore(
    engine,
    useShallow((s) => ({
      showBestMoves: s.showBestMoves,
      recoveryAttempts: s.recoveryAttempts,
      status: s.status,
      build: s.build,
      engineName: s.engineName,
      applied: s.applied,
      error: s.error,
      fallbackReason: s.fallbackReason,
      config: s.config,
      analysis: s.analysis,
      terminal: s.terminal,
    })),
  )
  const actions = engine.getState()
  const { status, analysis, config, showBestMoves } = state
  const busy = status === 'analyzing'
  const statusLabel = statusText(m)[status] ?? status
  const threads = state.applied?.threads

  return (
    <section aria-label={m.engine.section} className="border-b border-line px-4 py-3">
      {/* One row: name, status, and the stop / restart icons. */}
      <div className="flex items-center gap-1.5">
        <h2 className="me-auto flex min-w-0 items-center gap-1.5 text-sm font-semibold" title={state.engineName ?? 'Stockfish 19'}>
          <SmoothIcon icon={Cpu} className="size-4 shrink-0 text-fg-muted" />
          <span className="truncate">{state.engineName ?? 'Stockfish 19'}</span>
        </h2>
        <span
          role="status"
          aria-label={m.engine.statusAria(statusLabel)}
          className={`shrink-0 whitespace-nowrap rounded-sm px-1.5 py-0.5 text-[11px] font-semibold ${
            status === 'error'
              ? 'bg-danger/20 text-danger'
              : busy
                ? 'bg-secondary/12 text-secondary'
                : 'bg-elevated text-fg-muted'
          }`}
        >
          {statusLabel}
          {busy && analysis !== null && analysis.depth > 0 ? m.engine.depthSuffix(analysis.depth) : ''}
        </span>
        <button
          type="button"
          onClick={() => actions.stop()}
          disabled={!busy}
          aria-label={m.engine.stop}
          title={m.engine.stop}
          className={ICON_BUTTON}
        >
          <SmoothIcon icon={StopIcon} className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => actions.restart()}
          disabled={state.terminal !== null || status === 'error' || status === 'loading'}
          aria-label={m.engine.restart}
          title={m.engine.restart}
          className={ICON_BUTTON}
        >
          <SmoothIcon icon={RotateCcw} className="size-3.5" />
        </button>
      </div>

      {state.build !== null && (
        <p className="mt-1 text-xs text-fg-subtle" data-testid="engine-build">
          {state.build.label}
          {threads !== undefined && state.build.threaded ? m.engine.threads(threads) : ''}
          {state.applied !== null && state.applied.hashMb > 0 ? m.engine.hash(state.applied.hashMb) : ''}
        </p>
      )}
      {state.fallbackReason !== null && status !== 'error' && (
        <p className="mt-1 text-xs text-warning" role="note">
          {m.engine.singleThreaded} <span dir="ltr">{state.fallbackReason}</span>
        </p>
      )}
      {state.error !== null && status === 'error' && (
        <div className="mt-2 rounded-sm border border-danger/40 bg-danger/10 px-2 py-1.5 text-xs text-danger" role="alert">
          <p>{m.engine.errors?.[state.error.code] ?? state.error.message}</p>
          {m.engine.errors !== null && (
            <p className="mt-0.5 text-[11px] text-fg-subtle" dir="ltr">
              {state.error.message}
            </p>
          )}
          <p className="mt-0.5 text-fg-muted">{m.engine.keepsWorking}</p>
          <button
            type="button"
            onClick={() => actions.retry()}
            className="mt-1.5 inline-flex items-center gap-1 rounded-sm bg-elevated px-2 py-1 font-semibold text-fg hover:bg-line"
          >
            <SmoothIcon icon={RefreshCw} className="size-3.5" />
            {m.engine.retry}
          </button>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div role="radiogroup" aria-label={m.engine.depthGroup} className="inline-flex overflow-hidden rounded-sm border border-line">
          {(['standard', 'deep'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={config.mode === mode}
              onClick={() => actions.setMode(mode)}
              className={`px-2 py-0.5 text-xs font-semibold max-lg:min-h-9 max-lg:px-3 ${
                config.mode === mode ? 'bg-secondary text-on-secondary' : 'bg-elevated text-fg-muted hover:text-fg'
              }`}
            >
              {mode === 'standard' ? m.engine.standard(config.standardDepth) : m.engine.deep(config.deepDepth)}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-fg-muted max-lg:min-h-9">
          <input
            type="checkbox"
            checked={showBestMoves}
            onChange={(event) => actions.setShowBestMoves(event.target.checked)}
            className="accent-secondary"
          />
          {m.engine.showBestMoves}
        </label>
      </div>

      <Candidates state={state} showBestMoves={showBestMoves} />
    </section>
  )
}

function Candidates({
  state,
  showBestMoves,
}: {
  state: Pick<EngineStore, 'status' | 'analysis' | 'terminal'>
  showBestMoves: boolean
}) {
  const { m } = useI18n()
  if (state.terminal !== null) {
    return (
      <p className="mt-2 text-xs text-fg-muted">
        {state.terminal.kind === 'checkmate'
          ? m.engine.mateNothing(state.terminal.winner)
          : m.engine.drawNothing(state.terminal.reason)}
      </p>
    )
  }
  const lines = state.analysis?.lines ?? []
  if (!showBestMoves) {
    return <p className="mt-2 text-xs text-fg-subtle">{m.engine.candidatesHidden}</p>
  }
  if (lines.length === 0) {
    const text =
      state.status === 'loading'
        ? m.engine.loading
        : state.status === 'analyzing'
          ? m.engine.analyzing
          : state.status === 'error'
            ? m.engine.noneAvailable
            : m.engine.noneYet
    return <p className="mt-2 text-xs text-fg-subtle">{text}</p>
  }
  return (
    <ol aria-label={m.engine.candidates} className="mt-2 flex flex-col gap-1">
      {lines.map((line) => (
        <CandidateRow key={line.multipv} line={line} />
      ))}
      {state.analysis !== null && (
        <li className="text-[11px] text-fg-subtle">
          {m.engine.depthLine(state.analysis.depth)}
          {state.analysis.nps !== undefined ? ` · ${Math.round(state.analysis.nps / 1000)} kN/s` : ''}
          {state.analysis.complete ? m.engine.done : ''}
        </li>
      )}
    </ol>
  )
}

function CandidateRow({ line }: { line: CandidateLine }) {
  const text = formatScore(line.score)
  const positive = line.score.kind === 'mate' ? line.score.winner === 'w' : line.score.cp >= 0
  const moves = line.pvSan.slice(0, PV_PREVIEW).join(' ')
  return (
    <li className="flex items-start gap-2 text-xs" data-testid="candidate-line" dir="ltr">
      <span
        className={`w-12 shrink-0 rounded-sm px-1 py-0.5 text-center font-bold tabular-nums ${
          positive ? 'bg-[#f0f0f0] text-[#312e2b]' : 'bg-[#403d39] text-[#f0f0f0]'
        }`}
      >
        {text}
      </span>
      <span className="min-w-0 truncate pt-0.5 text-fg-muted" title={line.pvSan.join(' ')}>
        {moves}
        {line.pvSan.length > PV_PREVIEW ? ' …' : ''}
      </span>
    </li>
  )
}

