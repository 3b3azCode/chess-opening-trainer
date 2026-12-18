import { BookOpen, ChartNoAxesColumn, ChessPawn, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Microscope, Play, RefreshCcw, SkipForward } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { Collapsible } from '@/components/ui/Collapsible'
import { StudyProgress } from '@/components/ui/StudyProgress'
import { MoveHistory } from '@/components/workspace/MoveHistory'
import { BELOW_LG_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import { ControlButton } from '@/components/workspace/WorkspaceControls'
import { modeLabel } from '@/features/training/reviewQueue'
import { focusedClassification, hidesBestMove, historyBadges } from '@/features/training/trainingView'
import { useI18n } from '@/i18n'
import { useContent } from '@/i18n/content'
import type { Messages } from '@/i18n'
import type { ContentText } from '@/i18n/content'
import type { RepertoireService } from '@/openings/repertoire.service'
import type { ChessStore } from '@/stores/chess.store'
import { computeStats } from '@/training/session-summary.service'
import { acceptsPlayerMove, isFinished } from '@/training/training.state-machine'
import type { TrainingSession } from '@/training/training.session'
import type { TrainingState } from '@/training/training.types'
import { ClassificationDetails } from './ClassificationDetails'
import { HintPanel } from './HintPanel'
import { LearnCard } from './LearnCard'
import { SessionMenu } from './SessionMenu'
import { SessionStatsView } from './SessionStatsView'
import { SessionSummary } from './SessionSummary'
import type { SummaryActions } from './SessionSummary'
import { TrainingFeedback } from './TrainingFeedback'
import { StageStepper } from './StageStepper'
import type { StageStepperProps } from './StageStepper'
import { explorerPath } from '@/components/openings/labels'
import { lineKey } from '@/progress/progress.types'
import type { ProgressState } from '@/progress/progress.types'
import { useProgressStore } from '@/stores/progress.store'
import { resumeStore } from '@/stores/resume.store'
import { useEffect } from 'react'
import { stageOfMode } from '@/training/stages'
import { configToParams, defaultConfig } from '@/training/training.config'

interface TrainingPanelProps {
  session: TrainingSession
  state: TrainingState
  store: StoreApi<ChessStore>
  repertoire: RepertoireService
  summaryActions: SummaryActions
  saved: boolean
  onSetup: () => void
  /** Pauses the session and opens the exploration board (not scored). */
  onExplore?: () => void
}

/**
 * Right panel of a training session, in reading order: what to do now (status, feedback, one
 * action), then the moves. Move details and session statistics are closed until asked for, and
 * everything else about the session lives in its menu.
 */
export function TrainingPanel({ session, state, store, repertoire, summaryActions, saved, onSetup, onExplore }: TrainingPanelProps) {
  const { m } = useI18n()
  const content = useContent(repertoire.opening.id)
  const { snapshot } = useStore(store, useShallow((s) => ({ snapshot: s.snapshot })))
  const { config, phase } = state
  const finished = isFinished(phase)
  const canAct = acceptsPlayerMove(phase) && state.decision !== null && snapshot.isLive
  const stats = computeStats(state)
  const focused = focusedClassification(state, snapshot.cursor)
  const lastRound = state.rounds[state.rounds.length - 1]
  const learn = config.mode === 'learn'
  // Below lg: board-first study view. Move navigation is the sticky bar under the board
  // (ChessWorkspace `mobileControls`); history, details and session settings collapse.
  const compact = useMediaQuery(BELOW_LG_QUERY)
  const lessonStep = learn && state.lesson !== null ? Math.min(state.lesson.step + (finished ? 0 : 1), state.lesson.total) : null
  const lastMove = snapshot.cursor > 0 ? (snapshot.moves[snapshot.cursor - 1] ?? null) : null
  const history = (className: string) => (
    <MoveHistory
      moves={snapshot.moves}
      cursor={snapshot.cursor}
      onSelect={(ply) => store.getState().goTo(ply)}
      badges={historyBadges(state, m)}
      className={className}
    />
  )
  const decision = state.decision
  const learnDetails =
    learn && !finished && phase !== 'round-complete' && decision !== null &&
    (decision.opponentNote !== null || decision.recommended.note?.plan !== undefined || decision.recommended.note?.warning !== undefined || decision.accepted.length > 1)
  const showClassification = focused !== null && (config.showBadges || config.engineFeedback)
  const classification = showClassification ? (
    <ClassificationDetails move={focused} hideBestMove={hidesBestMove(state, focused)} engineOff={!config.engineFeedback} />
  ) : null

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto" role="region" aria-label={m.training.panel.region} data-compact={compact || undefined}>
      <header className="flex items-center gap-2 border-b border-line py-2.5 ps-5 pe-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-sm font-semibold">{modeLabel(m, config.mode, config.reviewSource)}</h1>
          {compact && lessonStep !== null && state.lesson !== null ? (
            <StudyProgress
              current={lessonStep}
              total={state.lesson.total}
              label={m.mobileStudy.lessonProgressLabel}
              text={m.training.panel.lessonStep(lessonStep, state.lesson.total)}
            />
          ) : null}
          <p className="mt-0.5 truncate text-xs text-fg-subtle" title={contextLabel(state, repertoire, content, m)}>
            {!(compact && lessonStep !== null) && (
              <span className="tabular-nums">
                {lessonStep !== null && state.lesson !== null
                  ? m.training.panel.lessonStep(lessonStep, state.lesson.total)
                  : m.training.panel.round(state.round, config.mode !== 'review' ? state.targetRounds : (config.reviewItems?.length ?? null))}
                {' · '}
              </span>
            )}
            <span data-testid="training-scope">{contextLabel(state, repertoire, content, m)}</span>
          </p>
        </div>
        <SessionMenu
          paused={phase === 'paused'}
          onPauseToggle={finished ? null : () => (phase === 'paused' ? session.resume() : session.pause())}
          onEnd={finished ? null : () => session.end()}
          onExplore={onExplore}
          onSetup={onSetup}
        />
      </header>

      <SessionStages state={state} repertoire={repertoire} />

      <PhaseStatus state={state} isLive={snapshot.isLive} m={m} lastMove={compact ? (lastMove?.san ?? null) : null} />

      {phase === 'paused' && (
        <div className="px-5 pb-4">
          <PrimaryButton onClick={() => session.resume()} icon={Play} label={m.training.controls.resume} />
        </div>
      )}
      {phase === 'round-complete' && lastRound !== undefined && (
        <div className="flex flex-col gap-4 px-5 pb-4 text-sm" data-testid="round-complete">
          <RoundEndText round={lastRound} repertoire={repertoire} content={content} m={m} />
          <PrimaryButton onClick={() => session.nextRound()} icon={SkipForward} label={m.training.controls.nextRound} />
        </div>
      )}

      {finished && phase === 'completed' && (
        <>
          {lastRound !== undefined && lastRound.end !== 'abandoned' && (
            <div className="mx-4 mt-3 rounded-md bg-elevated/60 px-3 py-2 text-sm">
              <RoundEndText round={lastRound} repertoire={repertoire} content={content} m={m} />
            </div>
          )}
          <SessionSummary repertoire={repertoire} state={state} stats={stats} actions={summaryActions} saved={saved} />
        </>
      )}

      {/* While an answer is revealed the hint panel already says it. */}
      {!finished && state.feedback !== null && !(state.feedback.kind === 'revealed' && (state.hint?.level ?? 0) > 0) && (
        <TrainingFeedback
          repertoire={repertoire}
          feedback={state.feedback}
          open={phase === 'feedback'}
          onRetry={() => session.dismissFeedback()}
          onFollow={() => session.followAlternative()}
        />
      )}

      {!finished && learn && phase !== 'round-complete' && (
        <LearnCard
          repertoire={repertoire}
          decision={state.decision}
          canAct={canAct}
          canRepeat={snapshot.moves.slice(state.prefixPlies).some((move) => move.color === config.side)}
          onDemonstrate={() => session.demonstrate()}
          onRepeat={() => session.repeatDecision()}
          variant={compact ? 'essential' : 'full'}
        />
      )}
      {!finished && !learn && state.decision !== null && (
        <HintPanel
          repertoire={repertoire}
          hint={state.hint}
          hintsEnabled={config.hintsEnabled}
          canAct={canAct}
          onHint={() => session.requestHint()}
          onReveal={() => session.reveal()}
        />
      )}

      {!compact && (
        <>
          {history('max-h-64 min-h-20 border-t border-line pt-2 lg:max-h-none lg:min-h-28 lg:flex-1')}
          <div role="group" aria-label={m.controls.moveNavigation} dir="ltr" className="flex gap-1.5 px-4 pt-2.5">
            <ControlButton label={m.controls.first} shortcut="Home" icon={ChevronFirst} onClick={() => store.getState().goToStart()} disabled={snapshot.cursor === 0} />
            <ControlButton label={m.controls.previous} shortcut="ArrowLeft" icon={ChevronLeft} onClick={() => store.getState().goToPrevious()} disabled={snapshot.cursor === 0} />
            <ControlButton label={m.controls.next} shortcut="ArrowRight" icon={ChevronRight} onClick={() => store.getState().goToNext()} disabled={snapshot.isLive} />
            <ControlButton label={m.controls.last} shortcut="End" icon={ChevronLast} onClick={() => store.getState().goToLive()} disabled={snapshot.isLive} />
            <ControlButton label={m.controls.flip} shortcut="F" icon={RefreshCcw} onClick={() => store.getState().flipBoard()} />
          </div>
        </>
      )}

      <div className="flex flex-col gap-2 px-3 py-3 lg:px-4">
        {compact && learnDetails && (
          <Collapsible title={m.mobileStudy.explanation} icon={BookOpen} level={3} className="text-sm">
            <LearnCard
              repertoire={repertoire}
              decision={state.decision}
              canAct={canAct}
              canRepeat={false}
              onDemonstrate={() => session.demonstrate()}
              onRepeat={() => session.repeatDecision()}
              variant="details"
            />
          </Collapsible>
        )}
        {compact && (
          <Collapsible title={m.mobileStudy.moveList} icon={ChessPawn} className="text-sm" hint={snapshot.moves.length > 0 ? String(snapshot.moves.length) : undefined} level={3}>
            {history('-mx-4 max-h-56')}
          </Collapsible>
        )}
        {classification !== null && focused !== null && (
          <Collapsible title={m.training.details.toggle} icon={Microscope} className="text-sm" hint={<bdi dir="ltr">{focused.san}</bdi>} level={3}>
            <div className="-mx-4 -my-3">{classification}</div>
          </Collapsible>
        )}
        {!finished && !learn && (
          <Collapsible title={m.training.stats.recall} icon={ChartNoAxesColumn} className="text-sm" hint={stats.recallAccuracy === null ? undefined : `${Math.round(stats.recallAccuracy * 100)}%`} level={3}>
            <div className="-mx-4 -my-3"><SessionStatsView stats={stats} engineFeedback={config.engineFeedback} /></div>
          </Collapsible>
        )}
      </div>
    </div>
  )
}

function PrimaryButton({ label, onClick, icon: Icon }: { label: string; onClick: () => void; icon: typeof Play }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-bold text-on-accent transition-colors hover:bg-accent-hover"
    >
      <SmoothIcon icon={Icon} className="size-4 rtl:-scale-x-100" />
      {label}
    </button>
  )
}

/** Learn → Train → Practice for the session's line or scope; nothing for mistake review. */
function SessionStages({ state, repertoire }: { state: TrainingState; repertoire: RepertoireService }) {
  const progress = useProgressStore((s) => s.progress)
  const stage = stageOfMode(state.config.mode)
  // Resume point for the opening page: the line (Train) or variation (Practice) of this session.
  const { scope } = state.config
  const variationId = state.targetLine?.variationId ?? (scope.kind === 'variation' ? scope.variationId : null)
  const lineId = state.targetLine?.id ?? null
  useEffect(() => {
    if (stage === null || variationId === null) return
    resumeStore.getState().record(repertoire.opening.id, { variationId, lineId, stage, ply: 0 })
  }, [repertoire, stage, variationId, lineId])
  if (stage === null) return null
  return <StageStepper className="px-5 pt-2" {...stageProps(stage, state, repertoire, progress)} />
}

function stageProps(
  current: NonNullable<ReturnType<typeof stageOfMode>>,
  state: TrainingState,
  repertoire: RepertoireService,
  progress: ProgressState,
): StageStepperProps {
  const { opening } = repertoire
  const { scope } = state.config
  const line = state.targetLine
  const variationId = line?.variationId ?? (scope.kind === 'variation' ? scope.variationId : undefined)
  const href = (page: 'learn' | 'practice', mode: 'learn' | 'drill', withLine: boolean): string => {
    const params = configToParams({
      ...defaultConfig(opening.id, mode, opening.trainingSide),
      scope,
      ...(withLine && line !== null ? { lineId: line.id } : {}),
    })
    params.set('run', '1')
    return `/${page}?${params.toString()}`
  }
  const key = line === null ? null : lineKey(opening.id, line.id)
  return {
    current,
    links: {
      learn: explorerPath(opening.id, variationId, line?.id),
      train: href('learn', 'learn', true),
      practice: href('practice', 'drill', false),
    },
    done:
      key === null
        ? {}
        : { learn: progress.explored[key] !== undefined, train: progress.learned[key] !== undefined, practice: (progress.lines[key]?.completions ?? 0) > 0 },
  }
}

function contextLabel(state: TrainingState, repertoire: RepertoireService, content: ContentText, m: Messages): string {
  if (state.config.mode === 'learn' && state.targetLine !== null) return m.training.panel.line(content.lineName(state.targetLine))
  const scope = state.config.scope
  switch (scope.kind) {
    case 'all':
      return m.training.setup.scopeAll
    case 'category': {
      const category = repertoire.opening.categories.find((item) => item.id === scope.categoryId)
      return category === undefined ? scope.categoryId : m.training.setup.group(content.categoryName(category))
    }
    case 'variation': {
      const variation = repertoire.getVariation(scope.variationId)
      return variation === null ? scope.variationId : content.variationName(variation)
    }
    case 'variations':
      return scope.variationIds
        .map((id) => repertoire.getVariation(id))
        .filter((variation) => variation !== null)
        .map((variation) => content.variationName(variation))
        .join(' · ')
  }
}

function PhaseStatus({ state, isLive, m, lastMove = null }: { state: TrainingState; isLive: boolean; m: Messages; lastMove?: string | null }) {
  const t = m.training.panel
  let text: string | null = null
  let hint: string | null = null
  switch (state.phase) {
    case 'idle':
    case 'initializing':
      text = t.starting
      break
    case 'awaiting-move':
    case 'feedback':
      text = isLive ? t.yourMove(state.config.side) : t.viewingHistory
      if (isLive && state.config.mode !== 'learn' && state.feedback === null) hint = t.findMove
      break
    case 'opponent-thinking':
      text = t.opponentThinking
      break
    case 'paused':
      text = t.paused
      break
    case 'round-complete':
      text = t.roundComplete
      break
    case 'completed':
      text = state.config.mode === 'learn' ? m.training.learn.lessonDone : t.completed
      break
    case 'error':
      text = t.error
      break
  }
  return (
    <div className="flex items-start gap-2 px-5 pt-4 pb-3">
      <div className="min-w-0 flex-1">
        <p
          className={`${isLive ? 'text-xl' : 'text-base'} font-bold leading-tight ${state.phase === 'error' ? 'text-danger' : 'text-fg'}`}
          aria-live="polite"
          data-testid="training-status"
          data-phase={state.phase}
        >
          {text}
        </p>
        {hint !== null && <p className="mt-1 text-sm text-fg-muted">{hint}</p>}
      </div>
      {lastMove !== null && (
        <span className="shrink-0 rounded-md bg-elevated px-2 py-0.5 font-mono text-sm font-bold" dir="ltr" title={m.explorer.currentMove} data-testid="current-move">
          <span className="sr-only">{m.explorer.currentMove}: </span>
          {lastMove}
        </span>
      )}
    </div>
  )
}

function RoundEndText({
  round,
  repertoire,
  content,
  m,
}: {
  round: TrainingState['rounds'][number]
  repertoire: RepertoireService
  content: ContentText
  m: Messages
}) {
  if (round.end === 'review-solved') return <p className="font-semibold">{m.training.panel.reviewSolved}</p>
  if (round.end === 'no-continuation') return <p className="text-fg-muted">{m.training.panel.noContinuation}</p>
  if (round.end === 'abandoned') return null
  const line = round.endpointLineIds.map((id) => repertoire.getLine(id)).find((item) => item !== null) ?? null
  if (line === null) return null
  return (
    <div>
      <p className="font-semibold">{m.training.panel.endpointReached(content.endpointTitle(line))}</p>
      <p className="mt-0.5 text-fg-muted">{content.endpointSummary(line)}</p>
    </div>
  )
}
