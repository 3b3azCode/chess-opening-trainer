import {
  ArrowLeft,
  BookOpen,
  Target,
  ChessPawn,
  Check,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Cpu,
  Eye,
  GraduationCap,
  Lightbulb,
  RefreshCcw,
  Repeat2,
  Split,
  Swords,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { Collapsible } from '@/components/ui/Collapsible'
import { StudyProgress } from '@/components/ui/StudyProgress'
import { MoveHistory } from '@/components/workspace/MoveHistory'
import { BELOW_LG_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import { ControlButton } from '@/components/workspace/WorkspaceControls'
import { useI18n } from '@/i18n'
import type { Messages } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { ContentText, TranslatedNote } from '@/i18n/content'
import { findEngineCheck, formatEngineScore, getEngineChecks } from '@/openings/engine-checks'
import type { EngineCheckRecord } from '@/openings/engine-checks'
import type { LinePly, LineRecord, MoveNote, MoveRole, VariationRecord } from '@/openings/opening.types'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { ChessStore } from '@/stores/chess.store'
import { configToParams, defaultConfig, teachableLines } from '@/training/training.config'
import { StageStepper } from '@/components/training/StageStepper'
import { Dropdown } from '@/components/ui/Dropdown'
import type { DropdownOption } from '@/components/ui/Dropdown'
import { STAGES, STAGE_TINT } from '@/training/stages'
import { lineStages, nextUnlearnedLine, stageCounts } from '@/training/next-step'
import { LineCompleteCard, VariationCompleteCard } from '@/components/training/CompletionCards'
import type { LearningStage } from '@/training/stages'
import type { ProgressState } from '@/progress/progress.types'
import type { CSSProperties } from 'react'
import { lineKey } from '@/progress/progress.types'
import { useProgressStore } from '@/stores/progress.store'
import { Breadcrumbs } from './Breadcrumbs'
import { DifficultyDots } from './DifficultyDots'
import { ENDPOINT_ICONS, LINE_KIND_ICONS, TRACK_ICONS } from './icons'
import { ROLE_STYLES } from './labels'
import { OpeningFlag } from '@/components/openings/OpeningFlag'
import { nextVariationOf } from './opening-view.utils'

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
  primary: 'border-s-fg-subtle',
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
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const { opening } = repertoire
  const nameOf = (id: string): string | undefined => {
    const found = repertoire.getVariation(id)
    return found === null ? undefined : content.variationName(found)
  }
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
  const compact = useMediaQuery(BELOW_LG_QUERY)

  // What comes after this line: the next line of the same list, the next variation of the tree.
  const lineIndex = line === null ? -1 : lines.findIndex((candidate) => candidate.id === line.id)
  // "Learn next line": the next line of this variation not learned yet, else simply the next one.
  const progressNow = useProgressStore((state) => state.progress)
  const nextLine =
    (line === null ? null : nextUnlearnedLine(repertoire, progressNow, variation.id, line.id)) ?? (lineIndex < 0 ? null : (lines[lineIndex + 1] ?? null))
  const nextVariation = nextVariationOf(repertoire, variation.id)
  const trainHref = line === null ? null : learnHref(repertoire, line)
  // Learn → Train → Practice for this line: links keep the line (Practice: its variation), checks
  // come from saved progress (Train: the line was played to its end with help; Practice: from memory).
  const progress = useProgressStore((state) => state.progress)
  const key = line === null ? null : lineKey(opening.id, line.id)
  // LEARN stage done: the line was read to its last move (kept once, synced with the account).
  useEffect(() => {
    if (atEnd && line !== null) useProgressStore.getState().recordExplored(opening.id, line.id)
  }, [atEnd, line, opening.id])
  const stepper = (
    <StageStepper
      current="learn"
      className="mt-2"
      links={{ ...(trainHref !== null && { train: trainHref }), practice: practiceHref(repertoire, variation.id) }}
      done={
        key === null
          ? {}
          : { learn: progress.explored[key] !== undefined, train: progress.learned[key] !== undefined, practice: (progress.lines[key]?.completions ?? 0) > 0 }
      }
    />
  )

  // Variation and line selectors, with real progress (the LEARN stage counts as "learned").
  const stagesOf = (lineId: string): Record<LearningStage, boolean> => stageState(progress, opening.id, lineId)
  const linesOfVariation = (id: string): readonly LineRecord[] => {
    const own = repertoire.getLines(id)
    return own.length > 0 ? own : repertoire.getLines(id, { includeDescendants: true })
  }
  const variationOptions: DropdownOption<string>[] = []
  const addVariation = (item: VariationRecord, depth: number): void => {
    const itemLines = linesOfVariation(item.id)
    const learned = itemLines.filter((candidate) => stagesOf(candidate.id).learn).length
    variationOptions.push({
      value: item.id,
      label: content.variationName(item),
      depth,
      meta: <LearnedCount learned={learned} total={itemLines.length} />,
      metaLabel: m.explorer.linesLearned(learned, itemLines.length),
    })
    for (const child of repertoire.getChildren(item.id)) addVariation(child, depth + 1)
  }
  for (const root of repertoire.getRootVariations()) addVariation(root, 0)
  const lineOptions: DropdownOption<string>[] = lines.map((candidate) => {
    const stages = stagesOf(candidate.id)
    return {
      value: candidate.id,
      label: content.lineName(candidate),
      icon: LINE_KIND_ICONS[candidate.kind],
      meta: <StageDots stages={stages} />,
      metaLabel: STAGES.map((stage) => `${m.stages.names[stage]}: ${stages[stage] ? m.stages.done : m.stages.notYet}`).join(', '),
    }
  })
  const learnedHere = lines.filter((candidate) => stagesOf(candidate.id).learn).length
  const selectors = (
    <div className="mt-2 flex flex-col gap-2" data-testid="explorer-selectors">
      <Dropdown
        label={m.explorer.variationLabel}
        value={variation.id}
        options={variationOptions}
        onChange={onSelectVariation}
        variant="large"
        testId="variation-select"
      />
      {lines.length > 1 && line !== null && (
        <Dropdown
          label={m.explorer.lineLabel}
          value={line.id}
          options={lineOptions}
          onChange={(lineId) => {
            const target = lines.find((candidate) => candidate.id === lineId)
            if (target !== undefined) onSelectLine(target.id, target.variationId)
          }}
          variant="large"
          testId="line-select"
        />
      )}
      <p className="flex flex-wrap items-center gap-x-2 px-1 text-xs text-fg-subtle tabular-nums" data-testid="explorer-line-progress">
        {lines.length > 1 && lineIndex >= 0 && (
          <>
            <span>{m.explorer.lineOf(lineIndex + 1, lines.length)}</span>
            <span aria-hidden="true">·</span>
          </>
        )}
        <span>{m.explorer.linesLearned(learnedHere, lines.length)}</span>
      </p>
    </div>
  )


  /** Current move: SAN, role and the note. `concise` keeps only the main explanation (mobile). */
  const currentMoveCard = (concise: boolean) =>
    currentPly === null ? (
      <p className="text-sm text-fg-subtle">{m.explorer.pressToFollow}</p>
    ) : (
      <div key={`${line?.id}-${cursor}`} className={`animate-fade-in rounded-md border border-line border-s-4 ${ROLE_EDGE[currentPly.role]} bg-sidebar/50 p-3`}>
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-base font-bold" dir="ltr">{currentPly.label}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE_STYLES[currentPly.role]}`}>{m.labels.roles[currentPly.role]}</span>
        </p>
        {note === null ? (
          <p className="mt-1 text-sm text-fg-subtle">{m.explorer.noNote}</p>
        ) : concise ? (
          <p className="mt-1.5 text-sm text-fg-muted">{content.note(note).text}</p>
        ) : (
          <NoteBody note={content.note(note)} m={m} />
        )}
      </div>
    )

  const EndpointIcon = line === null ? null : ENDPOINT_ICONS[line.endpoint.kind]
  // Completion: the line card, and the variation card once every line of it is learned.
  const counts = stageCounts(repertoire, progressNow, variation.id)
  const variationLearned = counts.total > 0 && counts.learn === counts.total
  const endpointCard =
    atEnd && line !== null ? (
      <div className="flex flex-col gap-3" data-testid="line-endpoint">
        {variationLearned && (
          <VariationCompleteCard stage="learn" variationName={content.variationName(variation)} counts={counts}>
            <div className="grid grid-cols-1 gap-2" role="group" aria-label={m.completion.variation}>
              <Link
                to={practiceHref(repertoire, variation.id)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-secondary/20 px-3 text-sm font-bold text-secondary transition-colors hover:bg-secondary/30 max-lg:h-11"
                data-testid="practice-variation"
              >
                <SmoothIcon icon={Target} className="size-4" /> {m.completion.practiceVariation}
              </Link>
              {nextVariation !== null && (
                <button type="button" onClick={() => onSelectVariation(nextVariation.id)} className={NEXT_ACTION} data-testid="learn-next-variation">
                  <span className="truncate">{m.completion.learnNextVariation}</span>
                  <SmoothIcon icon={ChevronsRight} className="size-4 shrink-0 rtl:rotate-180" />
                </button>
              )}
            </div>
          </VariationCompleteCard>
        )}
        <LineCompleteCard
          stage="learn"
          lineName={content.lineName(line)}
          done={{ ...lineStages(progressNow, opening.id, line.id), learn: true }}
          next={!variationLearned && nextLine !== null ? content.lineName(nextLine) : null}
        >
        <p className="flex items-center gap-1.5 text-xs font-semibold text-fg-muted">
          {EndpointIcon !== null && <SmoothIcon icon={EndpointIcon} className="size-3.5" />} {m.labels.endpoints[line.endpoint.kind]}
        </p>
        <p className="mt-1.5 font-bold">{content.endpointTitle(line)}</p>
        <p className="mt-1 line-clamp-3 text-fg-muted">{content.endpointSummary(line)}</p>
        {line.endpoint.transposesTo !== undefined && (
          <button
            type="button"
            onClick={() => onSelectVariation(line.endpoint.transposesTo!)}
            className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-fg hover:underline"
          >
            <SmoothIcon icon={Repeat2} className="size-4" />
            {m.explorer.continueIn(nameOf(line.endpoint.transposesTo) ?? '')}
          </button>
        )}
        <div className="mt-3 flex flex-col gap-2" role="group" aria-label={m.explorer.whatNext} data-testid="line-next-actions">
          {trainHref !== null && (
            <Link
              to={trainHref}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-bold text-on-accent transition-colors hover:bg-accent-hover max-lg:h-11"
            >
              <SmoothIcon icon={GraduationCap} className="size-4" /> {m.explorer.trainLine}
            </Link>
          )}
          {(nextLine !== null || nextVariation !== null) && (
            <div className="grid grid-cols-2 gap-2">
              {nextLine !== null && (
                <button
                  type="button"
                  title={content.lineName(nextLine)}
                  onClick={() => onSelectLine(nextLine.id, nextLine.variationId)}
                  className={`${NEXT_ACTION} ${nextVariation === null ? 'col-span-2' : ''}`}
                >
                  <span className="truncate">{m.explorer.nextLine}</span>
                  <SmoothIcon icon={ChevronRight} className="size-4 shrink-0 rtl:rotate-180" />
                </button>
              )}
              {nextVariation !== null && (
                <button
                  type="button"
                  title={content.variationName(nextVariation)}
                  onClick={() => onSelectVariation(nextVariation.id)}
                  className={`${NEXT_ACTION} ${nextLine === null ? 'col-span-2' : ''}`}
                >
                  <span className="truncate">{m.explorer.nextVariation}</span>
                  <SmoothIcon icon={ChevronsRight} className="size-4 shrink-0 rtl:rotate-180" />
                </button>
              )}
            </div>
          )}
          <Link
            to={`/openings/${opening.id}`}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-semibold text-fg-subtle transition-colors hover:text-fg max-lg:min-h-11"
            data-testid="back-to-overview"
          >
            <SmoothIcon icon={ArrowLeft} className="size-3.5 rtl:rotate-180" />
            {m.explorer.overview}
          </Link>
        </div>
        </LineCompleteCard>
      </div>
    ) : null

  const continuationList =
    continuations.length > 0 && line !== null ? (
      <ul className="space-y-1">
        {continuations.map((continuation) => {
          const isNext = nextInLine?.edgeId === continuation.edge.id
          const path = [...line.plies.slice(0, cursor).map((ply) => ply.uci), continuation.edge.uci]
          const target = isNext ? line : repertoire.findLineForPath(path, line.variationId)
          const names = continuation.variationIds.map(nameOf).filter((name): name is string => name !== undefined)
          return (
            <li key={continuation.edge.id}>
              <button
                type="button"
                disabled={target === null}
                onClick={() => target !== null && onSelectLine(target.id, target.variationId, cursor + 1)}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm transition-colors hover:bg-elevated/60 ${
                  isNext ? 'bg-elevated ring-1 ring-secondary/40' : ''
                }`}
              >
                <span className="w-14 shrink-0 font-mono font-bold" dir="ltr">{continuation.edge.san}</span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE_STYLES[continuation.role]}`}>
                  {m.labels.roles[continuation.role]}
                </span>
                <span className="min-w-0 truncate text-xs text-fg-subtle" title={names.join(', ')}>
                  {isNext ? m.explorer.thisLine : names.join(', ')}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    ) : null

  const TrackIcon = TRACK_ICONS[variation.track]
  const chips = (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      {variation.eco !== undefined && <span className="rounded-sm bg-elevated px-1.5 py-0.5 font-mono text-fg-muted">{variation.eco}</span>}
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${variation.track === 'aggressive' ? 'bg-rose-500/15 text-rose-300' : 'bg-fg/8 text-fg'}`}>
        <SmoothIcon icon={TrackIcon} className="size-3.5" /> {m.labels.track[variation.track]}
      </span>
      <DifficultyDots difficulty={variation.difficulty} />
      <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5 text-fg-subtle" title={m.explorer.viewOnlyTitle}>
        <SmoothIcon icon={Eye} className="size-3.5" /> {m.explorer.viewOnly}
      </span>
    </div>
  )

  const ancestryLinks =
    ancestry.length > 1 ? (
      <p className="flex flex-wrap items-center gap-1 text-xs">
        {ancestry.slice(0, -1).map((item) => (
          <button key={item.id} type="button" onClick={() => onSelectVariation(item.id)} className="text-fg-subtle underline-offset-2 hover:text-fg hover:underline">
            {content.variationName(item)} ›
          </button>
        ))}
      </p>
    ) : null

  const breadcrumbs = (
    <Breadcrumbs
      items={[
        { label: m.detail.openings, to: '/openings' },
        {
          label: content.openingName(opening.name),
          to: `/openings/${opening.id}`,
          icon: opening.flag !== undefined ? <OpeningFlag code={opening.flag} className="h-3" /> : undefined,
        },
      ]}
    />
  )
  const moveHistory = (className: string) => (
    <MoveHistory moves={snapshot.moves} cursor={cursor} onSelect={(ply) => store.getState().goTo(ply)} className={className} />
  )

  if (compact) {
    // Mobile / tablet: board-first study view. By default only the current move, its main
    // explanation, the next move and the progress; everything else lives in collapsible sections.
    // Move navigation is the sticky bar under the board (ChessWorkspace `mobileControls`).
    const total = line?.plies.length ?? 0
    const currentNote = note === null ? null : content.note(note)
    const hasTheory = currentNote !== null && (currentNote.threat !== undefined || currentNote.plan !== undefined || currentNote.warning !== undefined || (currentNote.motifs?.length ?? 0) > 0)
    return (
      <div className="flex flex-col" data-testid="explorer-compact">
        <header className="px-4 pb-2 pt-3">
          {breadcrumbs}
          <h1 className="sr-only">{content.variationName(variation)}</h1>
          {selectors}
          {stepper}
          {line !== null && <StudyProgress current={cursor} total={total} label={m.mobileStudy.progressLabel} text={m.mobileStudy.progress(cursor, total)} />}
        </header>

        <section aria-live="polite" aria-label={m.explorer.currentMove} className="space-y-2.5 px-4 pb-3">
          {currentMoveCard(true)}
          {nextInLine !== null && (
            <button
              type="button"
              onClick={() => store.getState().goToNext()}
              aria-label={m.mobileStudy.playNext(nextInLine.label)}
              className="flex w-full items-center gap-2.5 rounded-md border border-line bg-elevated/50 px-3 py-2 text-start text-sm transition-colors active:bg-elevated [touch-action:manipulation]"
              data-testid="next-move"
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">{m.mobileStudy.nextMove}</span>
              <span className="font-mono text-base font-bold" dir="ltr">{nextInLine.label}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE_STYLES[nextInLine.role]}`}>{m.labels.roles[nextInLine.role]}</span>
              <SmoothIcon icon={ChevronRight} className="ms-auto size-4 shrink-0 text-fg-subtle rtl:rotate-180" />
            </button>
          )}
          {endpointCard}
        </section>

        <div className="flex flex-col gap-2 px-3 pb-3">
          <Collapsible title={m.mobileStudy.theory} icon={BookOpen} level={3}>
            <div className="space-y-2.5 text-sm">
              {chips}
              {ancestryLinks}
              <p className="text-fg-muted">{content.variationDescription(variation)}</p>
              {hasTheory && currentNote !== null && <NoteBody note={{ ...currentNote, text: '' }} m={m} />}
              {check !== null && <EngineCheckCard check={check} openingId={opening.id} m={m} content={content} />}
            </div>
          </Collapsible>
          {continuationList !== null && (
            <Collapsible title={m.mobileStudy.otherMoves} icon={Split} hint={String(continuations.length)} level={3}>
              {continuationList}
            </Collapsible>
          )}
          <Collapsible title={m.mobileStudy.moveList} icon={ChessPawn} hint={snapshot.moves.length > 0 ? String(snapshot.moves.length) : undefined} level={3}>
            {moveHistory('-mx-4 max-h-56')}
          </Collapsible>
        </div>
      </div>
    )
  }

  // Desktop: one line in focus. Name, progress, moves, the current move and, at the end, what to do
  // next. Everything else (other lines and variations, theory, engine check, other moves) is folded.
  const currentNote = note === null ? null : content.note(note)
  const hasTheory = currentNote !== null && (currentNote.threat !== undefined || currentNote.plan !== undefined || currentNote.warning !== undefined || (currentNote.motifs?.length ?? 0) > 0)
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto" data-testid="explorer-focused">
      <header className="border-b border-line px-4 py-3">
        <Link to={`/openings/${opening.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg-subtle transition-colors hover:text-fg">
          <SmoothIcon icon={ArrowLeft} className="size-3.5 rtl:rotate-180" />
          <span className="sr-only">{m.explorer.backTo(content.openingName(opening.name))}</span>
          <span aria-hidden="true">{content.openingName(opening.name)}</span>
        </Link>
        <h1 className="sr-only">{content.variationName(variation)}</h1>
        {selectors}
        {stepper}
        {line !== null && <StudyProgress current={cursor} total={line.plies.length} label={m.mobileStudy.progressLabel} text={m.mobileStudy.progress(cursor, line.plies.length)} />}
      </header>

      {moveHistory('max-h-40 min-h-16')}
      <div className="flex gap-1.5 border-y border-line px-4 py-2" role="group" aria-label={m.controls.lineNavigation} dir="ltr">
        <ControlButton label={m.controls.first} shortcut="Home" icon={ChevronFirst} onClick={() => store.getState().goToStart()} disabled={cursor === 0} />
        <ControlButton label={m.controls.previous} shortcut="ArrowLeft" icon={ChevronLeft} onClick={() => store.getState().goToPrevious()} disabled={cursor === 0} />
        <ControlButton label={m.controls.next} shortcut="ArrowRight" icon={ChevronRight} onClick={() => store.getState().goToNext()} disabled={atEnd} />
        <ControlButton label={m.controls.last} shortcut="End" icon={ChevronLast} onClick={() => store.getState().goToLive()} disabled={atEnd} />
        <ControlButton label={m.controls.flip} shortcut="F" icon={RefreshCcw} onClick={() => store.getState().flipBoard()} />
      </div>

      <section aria-live="polite" aria-label={m.explorer.currentMove} className="space-y-3 px-4 py-3">
        {currentMoveCard(true)}
        {endpointCard}
      </section>

      <div className="mt-auto flex flex-col gap-2 px-3 pb-3">
        <Collapsible title={m.explorer.details} icon={BookOpen} level={2}>
          <div className="space-y-2.5 text-sm">
            {chips}
            {ancestryLinks}
            <p className="text-fg-muted">{content.variationDescription(variation)}</p>
            {hasTheory && currentNote !== null && <NoteBody note={{ ...currentNote, text: '' }} m={m} />}
            {check !== null && <EngineCheckCard check={check} openingId={opening.id} m={m} content={content} />}
          </div>
        </Collapsible>
        {continuationList !== null && (
          <Collapsible title={m.mobileStudy.otherMoves} icon={Split} hint={String(continuations.length)} level={2}>
            <div role="region" aria-label={m.explorer.nextMoves}>{continuationList}</div>
          </Collapsible>
        )}
      </div>
    </div>
  )
}

/** Learn session for this line (or, if the trainee's side plays a mistake in it, for its variation). */
function learnHref(repertoire: RepertoireService, line: LineRecord): string {
  const { opening } = repertoire
  const scope = { kind: 'variation' as const, variationId: line.variationId }
  const teachable = teachableLines(repertoire, scope, opening.trainingSide).some((candidate) => candidate.id === line.id)
  const params = configToParams({ ...defaultConfig(opening.id, 'learn', opening.trainingSide), scope, ...(teachable ? { lineId: line.id } : {}) })
  params.set('run', '1')
  return `/learn?${params.toString()}`
}

/** Learn / Train / Practice done for a line, from saved progress. */
function stageState(progress: ProgressState, openingId: string, lineId: string): Record<LearningStage, boolean> {
  const key = lineKey(openingId, lineId)
  return { learn: progress.explored[key] !== undefined, train: progress.learned[key] !== undefined, practice: (progress.lines[key]?.completions ?? 0) > 0 }
}

/** Three dots, one per stage, filled in the stage colour when done. */
function StageDots({ stages }: { stages: Record<LearningStage, boolean> }) {
  return (
    <span className="flex items-center gap-1" data-testid="stage-dots">
      {STAGES.map((stage) => (
        <span
          key={stage}
          data-stage={stage}
          data-done={stages[stage] || undefined}
          style={{ '--stage': STAGE_TINT[stage] } as CSSProperties}
          className={`size-2 rounded-full ${stages[stage] ? 'bg-[var(--stage)]' : 'ring-1 ring-inset ring-fg-subtle/50'}`}
        />
      ))}
    </span>
  )
}

/** "2/4" lines learned, with a check in the Learn colour when all are. */
function LearnedCount({ learned, total }: { learned: number; total: number }) {
  const all = total > 0 && learned === total
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${all ? 'text-[var(--stage)]' : 'text-fg-subtle'}`}
      style={{ '--stage': STAGE_TINT.learn } as CSSProperties}
    >
      {all && <SmoothIcon icon={Check} className="size-3.5" />}
      {learned}/{total}
    </span>
  )
}

/** Practice (from memory) for a whole variation: the drill, started at once. */
function practiceHref(repertoire: RepertoireService, variationId: string): string {
  const { opening } = repertoire
  const params = configToParams({ ...defaultConfig(opening.id, 'drill', opening.trainingSide), scope: { kind: 'variation', variationId } })
  params.set('run', '1')
  return `/practice?${params.toString()}`
}

const NEXT_ACTION =
  'inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md border border-line bg-elevated px-2 text-sm font-semibold text-fg-muted transition-colors hover:border-fg-subtle/40 hover:text-fg max-lg:h-11'

function EngineCheckCard({
  check,
  openingId,
  m,
  content,
}: {
  check: EngineCheckRecord
  openingId: string
  m: Messages
  content: ContentText
}) {
  const file = getEngineChecks(openingId)
  const meta = file === null
    ? ''
    : m.explorer.meta(file.engine.name ?? 'Stockfish', file.engine.nnue.length > 0 ? `, ${file.engine.nnue.join(', ')}` : '', file.generatedAt.slice(0, 10))
  const white = check.mate !== null ? check.mate > 0 : (check.scoreCp ?? 0) >= 0
  return (
    <div className="animate-fade-up rounded-md border border-line bg-sidebar/50 p-3 text-sm" data-testid="engine-check" title={meta}>
      <p className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold"><SmoothIcon icon={Cpu} className="size-4 text-fg-muted" /> {m.explorer.engineCheck}</span>
        <span className={`rounded-sm px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${white ? 'bg-white text-black' : 'bg-black text-white ring-1 ring-line'}`}>
          {formatEngineScore(check)}
        </span>
      </p>
      <p className="mt-1.5 text-fg-muted">{content.claim(check.lineId, check.label, check.claim)}</p>
      <p className="mt-1 text-xs text-fg-subtle">
        {m.explorer.depthView(check.depth)}
        {check.pv.length > 0 && (
          <>
            {' · '}
            <span className="font-mono" dir="ltr">{check.pv.slice(0, 6).join(' ')}</span>
          </>
        )}
      </p>
      <p className="mt-0.5 text-xs text-fg-subtle">{m.explorer.recorded(file?.engine.name ?? 'Stockfish')}</p>
    </div>
  )
}

function NoteBody({ note, m }: { note: TranslatedNote; m: Messages }) {
  return (
    <div className="mt-1.5 space-y-1.5 text-sm">
      {note.text !== '' && <p className="text-fg-muted">{note.text}</p>}
      {note.threat !== undefined && <Callout icon={Swords} label={m.explorer.threat} text={note.threat} />}
      {note.plan !== undefined && <Callout icon={Lightbulb} label={m.explorer.plan} text={note.plan} />}
      {note.warning !== undefined && <Callout icon={TriangleAlert} label={m.explorer.watchOut} text={note.warning} />}
      {note.motifs !== undefined && note.motifs.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label={m.explorer.motifs}>
          {note.motifs.map((motif) => (
            <li key={motif} className="rounded-full bg-elevated px-2 py-0.5 text-xs text-fg-muted">#{motif}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Callout({ icon: Icon, label, text }: { icon: LucideIcon; label: string; text: string }) {
  return (
    <p className="flex gap-1.5 text-fg-muted">
      <SmoothIcon icon={Icon} className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
      <span>
        <span className="font-semibold text-fg">{label}: </span>
        {text}
      </span>
    </p>
  )
}
