import {
  ChevronDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCcw,
} from 'lucide-react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { MoveHistory } from '@/components/workspace/MoveHistory'
import { ControlButton } from '@/components/workspace/WorkspaceControls'
import { findEngineCheck, formatEngineScore, getEngineChecks } from '@/openings/engine-checks'
import type { EngineCheckRecord } from '@/openings/engine-checks'
import type { LinePly, LineRecord, MoveNote, MoveRole, VariationRecord } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { ChessStore } from '@/stores/chess.store'
import { Breadcrumbs } from './Breadcrumbs'
import { DifficultyDots } from './DifficultyDots'
import { ENDPOINT_EMOJI, ENDPOINT_LABELS, LINE_KIND_EMOJI, LINE_KIND_LABELS, ROLE_LABELS, ROLE_STYLES } from './labels'
import { TONES } from './tones'
import { VariationTree } from './VariationTree'

interface ExplorerPanelProps {
  repertoire: RepertoireService
  store: StoreApi<ChessStore>
  variation: VariationRecord
  line: LineRecord | null
  currentPly: LinePly | null
  note: MoveNote | null
  onSelectVariation: (variationId: string) => void
  onSelectLine: (lineId: string, variationId: string, cursorAfterLoad?: number) => void
}

/** Leading border color of the current-move card, per role. */
const ROLE_EDGE: Readonly<Record<MoveRole, string>> = {
  primary: 'border-s-accent',
  alternative: 'border-s-sky-400',
  opponent: 'border-s-line',
  illustrative: 'border-s-line',
  mistake: 'border-s-danger',
  refutation: 'border-s-warning',
}

export function ExplorerPanel({
  repertoire,
  store,
  variation,
  line,
  currentPly,
  note,
  onSelectVariation,
  onSelectLine,
}: ExplorerPanelProps) {
  const { opening } = repertoire
  const { snapshot } = useStore(store, useShallow((state) => ({ snapshot: state.snapshot })))
  const cursor = snapshot.cursor
  const ancestry = repertoire.getAncestry(variation.id)
  const category = opening.categories.find((item) => item.id === variation.category)
  const ownLines = repertoire.getLines(variation.id)
  const lines = ownLines.length > 0 ? ownLines : repertoire.getLines(variation.id, { includeDescendants: true })
  const atEnd = line !== null && cursor === line.plies.length
  const positionKey = line === null ? null : cursor === 0 ? line.startKey : (line.plies[cursor - 1]?.toKey ?? null)
  const continuations = positionKey === null ? [] : repertoire.getContinuations(positionKey)
  const nextInLine = line?.plies[cursor] ?? null
  const check = line !== null && currentPly !== null ? findEngineCheck(opening.id, line.id, currentPly.label) : null

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      <header className="border-b border-line px-4 py-3">
        <Breadcrumbs
          items={[
            { label: 'Openings', to: '/openings' },
            { label: opening.name, to: `/openings/${opening.id}` },
          ]}
        />
        <h1 className="mt-2 flex items-center gap-2 text-lg font-bold leading-tight">
          {category !== undefined && (
            <span className={`grid size-7 shrink-0 place-items-center rounded-md text-base ${TONES[category.tone].tile}`} aria-hidden="true">
              {category.emoji}
            </span>
          )}
          {variation.name}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          {variation.eco !== undefined && <span className="rounded-sm bg-elevated px-1.5 py-0.5 font-mono text-fg-muted">{variation.eco}</span>}
          <span className={`rounded-full px-2 py-0.5 font-semibold ${variation.track === 'aggressive' ? 'bg-rose-500/15 text-rose-300' : 'bg-accent/15 text-accent'}`}>
            {variation.track === 'aggressive' ? '⚔️ Aggressive' : '✅ Main'}
          </span>
          <DifficultyDots difficulty={variation.difficulty} />
          <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5 text-fg-subtle" title="The board follows the selected line. Moves cannot be played here.">
            <Eye className="size-3.5" aria-hidden="true" /> View only
          </span>
        </div>
        {ancestry.length > 1 && (
          <p className="mt-2 flex flex-wrap items-center gap-1 text-xs">
            {ancestry.slice(0, -1).map((item) => (
              <button key={item.id} type="button" onClick={() => onSelectVariation(item.id)} className="text-fg-subtle underline-offset-2 hover:text-fg hover:underline">
                {item.name} ›
              </button>
            ))}
          </p>
        )}
        <details className="group mt-2">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-fg-muted hover:text-fg">
            About this variation
            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="mt-1.5 animate-fade-in text-sm text-fg-muted">{variation.description}</p>
        </details>
      </header>

      <details className="group border-b border-line px-4 py-2">
        <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-sm font-bold">
          <span><span aria-hidden="true">🌳</span> All variations</span>
          <ChevronDown className="size-4 text-fg-subtle transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <VariationTree repertoire={repertoire} selectedId={variation.id} onSelect={onSelectVariation} />
      </details>

      <section aria-labelledby="lines-heading" className="border-b border-line px-4 py-2">
        <h2 id="lines-heading" className="py-1 text-sm font-bold"><span aria-hidden="true">📜</span> Lines</h2>
        <ul className="space-y-0.5">
          {lines.map((candidate) => {
            const selected = candidate.id === line?.id
            return (
              <li key={candidate.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  title={LINE_KIND_LABELS[candidate.kind]}
                  onClick={() => onSelectLine(candidate.id, candidate.variationId)}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors ${
                    selected ? 'bg-elevated font-semibold text-fg' : 'text-fg-muted hover:bg-elevated/60 hover:text-fg'
                  }`}
                >
                  <span aria-hidden="true" className="w-5 shrink-0 text-center">{LINE_KIND_EMOJI[candidate.kind]}</span>
                  <span className="sr-only">{LINE_KIND_LABELS[candidate.kind]}: </span>
                  <span className="min-w-0 truncate">{candidate.name}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <MoveHistory
        moves={snapshot.moves}
        cursor={cursor}
        onSelect={(ply) => store.getState().goTo(ply)}
        className="max-h-48 min-h-20"
      />
      <div className="flex gap-1.5 border-y border-line px-4 py-2" role="group" aria-label="Line navigation">
        <ControlButton label="First move" shortcut="Home" icon={ChevronFirst} onClick={() => store.getState().goToStart()} disabled={cursor === 0} />
        <ControlButton label="Previous move" shortcut="ArrowLeft" icon={ChevronLeft} onClick={() => store.getState().goToPrevious()} disabled={cursor === 0} />
        <ControlButton label="Next move" shortcut="ArrowRight" icon={ChevronRight} onClick={() => store.getState().goToNext()} disabled={atEnd} />
        <ControlButton label="Last move" shortcut="End" icon={ChevronLast} onClick={() => store.getState().goToLive()} disabled={atEnd} />
        <ControlButton label="Flip board" shortcut="F" icon={RefreshCcw} onClick={() => store.getState().flipBoard()} />
      </div>

      <section aria-live="polite" aria-label="Current move" className="space-y-3 px-4 py-3">
        {currentPly === null ? (
          <p className="text-sm text-fg-subtle">▶ Press → to follow the line.</p>
        ) : (
          <div key={`${line?.id}-${cursor}`} className={`animate-fade-up rounded-md border border-line border-s-4 ${ROLE_EDGE[currentPly.role]} bg-sidebar/50 p-3`}>
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-bold" dir="ltr">{currentPly.label}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE_STYLES[currentPly.role]}`}>{ROLE_LABELS[currentPly.role]}</span>
            </p>
            {note === null ? <p className="mt-1 text-sm text-fg-subtle">No note for this move.</p> : <NoteBody note={note} />}
          </div>
        )}

        {check !== null && <EngineCheckCard check={check} openingId={opening.id} />}

        {atEnd && line !== null && (
          <div className="animate-pop rounded-md border border-accent/40 bg-accent/10 p-3 text-sm" data-testid="line-endpoint">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">
              {ENDPOINT_EMOJI[line.endpoint.kind]} {ENDPOINT_LABELS[line.endpoint.kind]}
            </p>
            <p className="mt-1 font-bold">{line.endpoint.title}</p>
            <p className="mt-1 text-fg-muted">{line.endpoint.summary}</p>
            {line.endpoint.transposesTo !== undefined && (
              <button
                type="button"
                onClick={() => onSelectVariation(line.endpoint.transposesTo!)}
                className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
              >
                🔁 Continue in {repertoire.getVariation(line.endpoint.transposesTo)?.name}
              </button>
            )}
          </div>
        )}
      </section>

      {continuations.length > 0 && line !== null && (
        <section aria-labelledby="continuations-heading" className="border-t border-line px-4 py-3">
          <h2 id="continuations-heading" className="text-sm font-bold"><span aria-hidden="true">🧩</span> Next moves</h2>
          <ul className="mt-2 space-y-1">
            {continuations.map((continuation) => {
              const isNext = nextInLine?.edgeId === continuation.edge.id
              const path = [...line.plies.slice(0, cursor).map((ply) => ply.uci), continuation.edge.uci]
              const target = isNext ? line : repertoire.findLineForPath(path, line.variationId)
              const names = continuation.variationIds
                .map((id) => repertoire.getVariation(id)?.name)
                .filter((name): name is string => name !== undefined)
              return (
                <li key={continuation.edge.id}>
                  <button
                    type="button"
                    disabled={target === null}
                    onClick={() => target !== null && onSelectLine(target.id, target.variationId, cursor + 1)}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors hover:bg-elevated/60 ${
                      isNext ? 'bg-elevated ring-1 ring-accent/40' : ''
                    }`}
                  >
                    <span className="w-14 shrink-0 font-mono font-bold" dir="ltr">{continuation.edge.san}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE_STYLES[continuation.role]}`}>
                      {ROLE_LABELS[continuation.role]}
                    </span>
                    <span className="min-w-0 truncate text-xs text-fg-subtle" title={names.join(', ')}>
                      {isNext ? '▶ This line' : names.join(', ')}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

function EngineCheckCard({ check, openingId }: { check: EngineCheckRecord; openingId: string }) {
  const file = getEngineChecks(openingId)
  const meta = file === null
    ? ''
    : `${file.engine.name ?? 'Stockfish'}${file.engine.nnue.length > 0 ? `, ${file.engine.nnue.join(', ')}` : ''}, recorded ${file.generatedAt.slice(0, 10)}. Not live analysis.`
  const white = check.mate !== null ? check.mate > 0 : (check.scoreCp ?? 0) >= 0
  return (
    <div className="animate-fade-up rounded-md border border-line bg-sidebar/50 p-3 text-sm" data-testid="engine-check" title={meta}>
      <p className="flex items-center justify-between gap-2">
        <span className="font-semibold">🤖 Engine check</span>
        <span className={`rounded-sm px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${white ? 'bg-white text-black' : 'bg-black text-white ring-1 ring-line'}`}>
          {formatEngineScore(check)}
        </span>
      </p>
      <p className="mt-1.5 text-fg-muted">{check.claim}</p>
      <p className="mt-1 text-xs text-fg-subtle">
        Depth {check.depth} · White&apos;s view
        {check.pv.length > 0 && (
          <>
            {' · '}
            <span className="font-mono" dir="ltr">{check.pv.slice(0, 6).join(' ')}</span>
          </>
        )}
      </p>
      <p className="mt-0.5 text-xs text-fg-subtle">{file?.engine.name ?? 'Stockfish'}, recorded, not live analysis</p>
    </div>
  )
}

function NoteBody({ note }: { note: MoveNote }) {
  return (
    <div className="mt-1.5 space-y-1.5 text-sm">
      <p className="text-fg-muted">{note.text}</p>
      {note.threat !== undefined && <Callout emoji="⚔️" label="Threat" text={note.threat} />}
      {note.plan !== undefined && <Callout emoji="💡" label="Plan" text={note.plan} />}
      {note.warning !== undefined && <Callout emoji="⚠️" label="Watch out" text={note.warning} />}
      {note.motifs !== undefined && note.motifs.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label="Motifs">
          {note.motifs.map((motif) => (
            <li key={motif} className="rounded-full bg-elevated px-2 py-0.5 text-xs text-fg-muted">#{motif}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Callout({ emoji, label, text }: { emoji: string; label: string; text: string }) {
  return (
    <p className="flex gap-1.5 text-fg-muted">
      <span aria-hidden="true">{emoji}</span>
      <span>
        <span className="font-semibold text-fg">{label}: </span>
        {text}
      </span>
    </p>
  )
}
