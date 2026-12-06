import { Cpu, Power, RefreshCw, RotateCcw, Square as StopIcon } from 'lucide-react'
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

/** Compact engine section: status, controls and up to three candidate lines (real Stockfish output). */
export function EnginePanel({ engine }: EnginePanelProps) {
  const { m } = useI18n()
  const state = useStore(
    engine,
    useShallow((s) => ({
      enabled: s.enabled,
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
  const { enabled, status, analysis, config } = state
  const busy = status === 'analyzing'
  const statusLabel = enabled ? statusText(m)[status] ?? status : m.engine.statusOff
  const threads = state.applied?.threads

  return (
    <section aria-label={m.engine.section} className="border-b border-line px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <Cpu className="size-4 text-fg-muted" aria-hidden="true" />
          {state.engineName ?? 'Stockfish 19'}
        </h2>
        <span
          role="status"
          aria-label={m.engine.statusAria(statusLabel)}
          className={`rounded-sm px-1.5 py-0.5 text-[11px] font-semibold ${
            !enabled
              ? 'bg-elevated text-fg-subtle'
              : status === 'error'
                ? 'bg-danger/20 text-danger'
                : busy
                  ? 'bg-accent/20 text-accent'
                  : 'bg-elevated text-fg-muted'
          }`}
        >
          {statusLabel}
          {enabled && busy && analysis !== null && analysis.depth > 0 ? m.engine.depthSuffix(analysis.depth) : ''}
        </span>
      </div>

      {enabled && state.build !== null && (
        <p className="mt-1 text-xs text-fg-subtle" data-testid="engine-build">
          {state.build.label}
          {threads !== undefined && state.build.threaded ? m.engine.threads(threads) : ''}
          {state.applied !== null && state.applied.hashMb > 0 ? m.engine.hash(state.applied.hashMb) : ''}
        </p>
      )}
      {enabled && state.fallbackReason !== null && status !== 'error' && (
        <p className="mt-1 text-xs text-warning" role="note">
          {m.engine.singleThreaded} <span dir="ltr">{state.fallbackReason}</span>
        </p>
      )}
      {enabled && state.error !== null && status === 'error' && (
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
            <RefreshCw className="size-3.5" aria-hidden="true" />
            {m.engine.retry}
          </button>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => (enabled ? actions.disable() : actions.enable())}
          aria-pressed={enabled}
          className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-semibold ${
            enabled ? 'bg-elevated text-fg hover:bg-line' : 'bg-accent text-white hover:bg-accent-hover'
          }`}
        >
          <Power className="size-3.5" aria-hidden="true" />
          {enabled ? m.engine.disable : m.engine.enable}
        </button>
        <button
          type="button"
          onClick={() => actions.stop()}
          disabled={!enabled || !busy}
          className="inline-flex items-center gap-1 rounded-sm bg-elevated px-2 py-1 text-xs font-semibold text-fg hover:bg-line disabled:cursor-not-allowed disabled:opacity-40"
        >
          <StopIcon className="size-3.5" aria-hidden="true" />
          {m.engine.stop}
        </button>
        <button
          type="button"
          onClick={() => actions.restart()}
          disabled={!enabled || state.terminal !== null || status === 'error' || status === 'loading'}
          className="inline-flex items-center gap-1 rounded-sm bg-elevated px-2 py-1 text-xs font-semibold text-fg hover:bg-line disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          {m.engine.restart}
        </button>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div role="radiogroup" aria-label={m.engine.depthGroup} className="inline-flex overflow-hidden rounded-sm border border-line">
          {(['standard', 'deep'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={config.mode === mode}
              onClick={() => actions.setMode(mode)}
              className={`px-2 py-0.5 text-xs font-semibold ${
                config.mode === mode ? 'bg-accent text-white' : 'bg-elevated text-fg-muted hover:text-fg'
              }`}
            >
              {mode === 'standard' ? m.engine.standard(config.standardDepth) : m.engine.deep(config.deepDepth)}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-fg-muted">
          <input
            type="checkbox"
            checked={config.showBestMoveArrow}
            onChange={(event) => actions.setShowBestMoveArrow(event.target.checked)}
            className="accent-[#81b64c]"
          />
          {m.engine.bestMoveArrow}
        </label>
      </div>

      {enabled && <Candidates state={state} />}
    </section>
  )
}

function Candidates({
  state,
}: {
  state: Pick<EngineStore, 'status' | 'analysis' | 'terminal'>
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

