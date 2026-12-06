import {
  AlertTriangle,
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Flag,
  Lightbulb,
  RefreshCcw,
  Swords,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { MoveHistory } from '@/components/workspace/MoveHistory'
import { ControlButton } from '@/components/workspace/WorkspaceControls'
import { findEngineCheck, formatEngineScore, getEngineChecks } from '@/openings/engine-checks'
import type { LinePly, LineRecord, MoveNote, VariationRecord } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { ChessStore } from '@/stores/chess.store'
import { ENDPOINT_LABELS, LINE_KIND_LABELS, ROLE_LABELS, ROLE_STYLES } from './labels'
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
  const ownLines = repertoire.getLines(variation.id)
  const lines = ownLines.length > 0 ? ownLines : repertoire.getLines(variation.id, { includeDescendants: true })
  const atEnd = line !== null && cursor === line.plies.length
  const positionKey = line === null ? null : cursor === 0 ? line.startKey : (line.plies[cursor - 1]?.toKey ?? null)
  const continuations = positionKey === null ? [] : repertoire.getContinuations(positionKey)
  const nextInLine = line?.plies[cursor] ?? null
  const check = line !== null && currentPly !== null ? findEngineCheck(opening.id, line.id, currentPly.label) : null
  const engineFile = getEngineChecks(opening.id)
  const lineVariation = line === null ? null : repertoire.getVariation(line.variationId)

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      <header className="border-b border-line px-4 py-3">
        <Link to={`/openings/${opening.id}`} className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg">
          <ArrowLeft className="size-3.5" aria-hidden="true" /> {opening.name}
        </Link>
        <h1 className="mt-1 text-base font-bold">{variation.name}</h1>
        <p className="text-xs text-fg-subtle">
          {variation.eco !== undefined && <>{variation.eco} · </>}
          {variation.track === 'aggressive' ? 'Aggressive option' : 'Main repertoire'}
          {ancestry.length > 1 && <> · {ancestry.slice(0, -1).map((item) => item.name).join(' › ')}</>}
        </p>
        <p className="mt-2 text-sm text-fg-muted">{variation.description}</p>
        <p className="mt-2 text-xs text-fg-subtle">Explorer: the board follows the selected line. Moves cannot be played here.</p>
      </header>

      <details className="border-b border-line px-4 py-2" open>
        <summary className="cursor-pointer py-1 text-sm font-bold">Variations</summary>
        <VariationTree repertoire={repertoire} selectedId={variation.id} onSelect={onSelectVariation} />
      </details>

      <section aria-labelledby="lines-heading" className="border-b border-line px-4 py-2">
        <h2 id="lines-heading" className="py-1 text-sm font-bold">Lines</h2>
        <ul className="space-y-1">
          {lines.map((candidate) => {
            const selected = candidate.id === line?.id
            return (
              <li key={candidate.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectLine(candidate.id, candidate.variationId)}
                  className={`w-full rounded-sm px-2 py-1.5 text-left text-sm transition-colors ${
                    selected ? 'bg-elevated text-fg' : 'text-fg-muted hover:bg-elevated/60 hover:text-fg'
                  }`}
                >
                  <span className="font-semibold">{candidate.name}</span>
                  <span className="block text-xs text-fg-subtle">{LINE_KIND_LABELS[candidate.kind]}</span>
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
        className="max-h-56 min-h-20"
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
          <p className="text-sm text-fg-muted">Start position. Step forward to follow the line.</p>
        ) : (
          <div>
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-base font-bold">{currentPly.label}</span>
              <span className={`rounded-sm px-1.5 py-0.5 text-xs font-semibold ${ROLE_STYLES[currentPly.role]}`}>
                {ROLE_LABELS[currentPly.role]}
              </span>
            </p>
            {note === null ? (
              <p className="mt-1 text-sm text-fg-subtle">No note for this move.</p>
            ) : (
              <NoteBody note={note} />
            )}
          </div>
        )}

        {check !== null && (
          <div className="rounded-md border border-line bg-sidebar/60 p-3 text-sm" data-testid="engine-check">
            <p className="flex items-center gap-1.5 font-semibold">
              <Cpu className="size-4 text-fg-subtle" aria-hidden="true" /> Recorded engine check
            </p>
            <p className="mt-1 text-fg-muted">Claim: {check.claim}</p>
            <p className="mt-1">
              <span className="font-bold tabular-nums">{formatEngineScore(check)}</span>
              <span className="text-xs text-fg-subtle"> (White&apos;s view, depth {check.depth})</span>
            </p>
            {check.pv.length > 0 && <p className="mt-1 text-xs text-fg-subtle">Engine line: {check.pv.join(' ')}</p>}
            {engineFile !== null && (
              <p className="mt-1 text-xs text-fg-subtle">
                {engineFile.engine.name ?? 'Stockfish'}
                {engineFile.engine.nnue.length > 0 ? `, ${engineFile.engine.nnue.join(', ')}` : ''}, recorded{' '}
                {engineFile.generatedAt.slice(0, 10)}. Not live analysis.
              </p>
            )}
          </div>
        )}

        {atEnd && line !== null && (
          <div className="rounded-md border border-accent/40 bg-accent/10 p-3 text-sm" data-testid="line-endpoint">
            <p className="flex items-center gap-1.5 font-semibold">
              <Flag className="size-4 text-accent" aria-hidden="true" /> {ENDPOINT_LABELS[line.endpoint.kind]}: {line.endpoint.title}
            </p>
            <p className="mt-1 text-fg-muted">{line.endpoint.summary}</p>
            {line.endpoint.transposesTo !== undefined && (
              <button
                type="button"
                onClick={() => onSelectVariation(line.endpoint.transposesTo!)}
                className="mt-2 text-sm font-semibold text-accent hover:underline"
              >
                Continue in {repertoire.getVariation(line.endpoint.transposesTo)?.name}
              </button>
            )}
          </div>
        )}
      </section>

      {continuations.length > 0 && line !== null && (
        <section aria-labelledby="continuations-heading" className="border-t border-line px-4 py-3">
          <h2 id="continuations-heading" className="text-sm font-bold">Continuations covered here</h2>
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
                    className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-elevated/60 ${
                      isNext ? 'bg-elevated' : ''
                    }`}
                  >
                    <span className="w-14 shrink-0 font-bold">{continuation.edge.san}</span>
                    <span className={`shrink-0 rounded-sm px-1.5 py-0.5 text-xs font-semibold ${ROLE_STYLES[continuation.role]}`}>
                      {ROLE_LABELS[continuation.role]}
                    </span>
                    <span className="min-w-0 truncate text-xs text-fg-subtle" title={names.join(', ')}>
                      {isNext ? 'Next in this line' : names.join(', ')}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {lineVariation !== null && lineVariation.id !== variation.id && (
        <p className="border-t border-line px-4 py-2 text-xs text-fg-subtle">Line from: {lineVariation.name}</p>
      )}
    </div>
  )
}

function NoteBody({ note }: { note: MoveNote }) {
  return (
    <div className="mt-1 space-y-1.5 text-sm">
      <p className="text-fg-muted">{note.text}</p>
      {note.threat !== undefined && (
        <p className="flex gap-1.5 text-fg-muted">
          <Swords className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
          <span><span className="font-semibold text-fg">Threat: </span>{note.threat}</span>
        </p>
      )}
      {note.plan !== undefined && (
        <p className="flex gap-1.5 text-fg-muted">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <span><span className="font-semibold text-fg">Plan: </span>{note.plan}</span>
        </p>
      )}
      {note.warning !== undefined && (
        <p className="flex gap-1.5 text-fg-muted">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <span><span className="font-semibold text-fg">Watch out: </span>{note.warning}</span>
        </p>
      )}
      {note.motifs !== undefined && note.motifs.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label="Motifs">
          {note.motifs.map((motif) => (
            <li key={motif} className="rounded-sm bg-elevated px-1.5 py-0.5 text-xs text-fg-muted">{motif}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
