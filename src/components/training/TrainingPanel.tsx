import { BookOpen, ChessPawn, Compass, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Flag, Pause, Play, RefreshCcw, Settings2, SkipForward } from 'lucide-react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { StoreApi } from 'zustand/vanilla'
import { ShowBestMovesToggle } from '@/components/analysis/ShowBestMovesToggle'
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
import { SessionStatsView } from './SessionStatsView'
import { SessionSummary } from './SessionSummary'
import type { SummaryActions } from './SessionSummary'
import { TrainingFeedback } from './TrainingFeedback'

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

/** Right panel of a training session: status, teaching / feedback, hints, moves, statistics, summary. */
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
      {!compact && (
        <div className="flex justify-end border-b border-line px-4 py-1.5">
          <ShowBestMovesToggle />
        </div>
      )}
      <header className="flex items-start gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-bold">{modeLabel(m, config.mode, config.reviewSource)}</h1>
          <p className="line-clamp-2 text-sm text-fg-muted" data-testid="training-scope">
            {contextLabel(state, repertoire, content, m)}
          </p>
          {compact && lessonStep !== null && state.lesson !== null ? (
            <StudyProgress
              current={lessonStep}
              total={state.lesson.total}
              label={m.mobileStudy.lessonProgressLabel}
              text={m.training.panel.lessonStep(lessonStep, state.lesson.total)}
            />
          ) : (
            <p className="mt-0.5 text-xs text-fg-subtle">
              {lessonStep !== null && state.lesson !== null
                ? m.training.panel.lessonStep(lessonStep, state.lesson.total)
                : config.mode !== 'review'
                  ? m.training.panel.round(state.round, state.targetRounds)
                  : m.training.panel.round(state.round, config.reviewItems?.length ?? null)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          {!finished && (
            <IconButton
              label={phase === 'paused' ? m.training.controls.resume : m.training.controls.pause}
              onClick={() => (phase === 'paused' ? session.resume() : session.pause())}
              icon={phase === 'paused' ? Play : Pause}
            />
          )}
          {!finished && <IconButton label={m.training.controls.end} onClick={() => session.end()} icon={Flag} />}
          {onExplore !== undefined && <IconButton label={m.review.explore.button} onClick={onExplore} icon={Compass} />}
          <IconButton label={m.training.controls.setup} onClick={onSetup} icon={Settings2} />
        </div>
      </header>

      <PhaseStatus state={state} isLive={snapshot.isLive} m={m} lastMove={compact ? (lastMove?.san ?? null) : null} />

      {phase === 'round-complete' && lastRound !== undefined && (
        <div className="mx-4 my-3 flex flex-col gap-2 rounded-md border border-accent/40 bg-accent/10 px-3 py-2.5 text-sm" data-testid="round-complete">
          <RoundEndText round={lastRound} repertoire={repertoire} content={content} m={m} />
          <button
            type="button"
            onClick={() => session.nextRound()}
            className="flex h-9 items-center justify-center gap-1.5 rounded-md bg-accent px-3 font-semibold text-on-accent hover:bg-accent-hover"
          >
            <SkipForward className="size-4 rtl:-scale-x-100" aria-hidden="true" />
            {m.training.controls.nextRound}
          </button>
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

      {!finished && state.feedback !== null && (
        <TrainingFeedback
          repertoire={repertoire}
          feedback={state.feedback}
          mode={config.mode}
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

      {compact ? (
        <div className="flex flex-col gap-2 px-3 py-3">
          {learnDetails || classification !== null ? (
            <Collapsible title={m.mobileStudy.explanation} icon={BookOpen} level={3}>
              <div className="space-y-3">
                {learnDetails && (
                  <LearnCard
                    repertoire={repertoire}
                    decision={state.decision}
                    canAct={canAct}
                    canRepeat={false}
                    onDemonstrate={() => session.demonstrate()}
                    onRepeat={() => session.repeatDecision()}
                    variant="details"
                  />
                )}
                {classification !== null && <div className="-mx-4">{classification}</div>}
              </div>
            </Collapsible>
          ) : null}
          <Collapsible title={m.mobileStudy.moveList} icon={ChessPawn} hint={snapshot.moves.length > 0 ? String(snapshot.moves.length) : undefined} level={3}>
            {history('-mx-4 max-h-56')}
          </Collapsible>
          <Collapsible title={m.mobileStudy.session} icon={Settings2} level={3}>
            <ShowBestMovesToggle />
          </Collapsible>
        </div>
      ) : (
        <>
          {classification}
          {history('max-h-64 min-h-20 lg:max-h-none lg:min-h-28 lg:flex-1')}
        </>
      )}

      {!compact && <div role="group" aria-label={m.controls.moveNavigation} dir="ltr" className="flex gap-1.5 border-t border-line px-4 py-2.5">
        <ControlButton label={m.controls.first} shortcut="Home" icon={ChevronFirst} onClick={() => store.getState().goToStart()} disabled={snapshot.cursor === 0} />
        <ControlButton label={m.controls.previous} shortcut="ArrowLeft" icon={ChevronLeft} onClick={() => store.getState().goToPrevious()} disabled={snapshot.cursor === 0} />
        <ControlButton label={m.controls.next} shortcut="ArrowRight" icon={ChevronRight} onClick={() => store.getState().goToNext()} disabled={snapshot.isLive} />
        <ControlButton label={m.controls.last} shortcut="End" icon={ChevronLast} onClick={() => store.getState().goToLive()} disabled={snapshot.isLive} />
        <ControlButton label={m.controls.flip} shortcut="F" icon={RefreshCcw} onClick={() => store.getState().flipBoard()} />
      </div>}

      {!finished && !learn && <SessionStatsView stats={stats} engineFeedback={config.engineFeedback} />}
    </div>
  )
}

function IconButton({ label, onClick, icon: Icon }: { label: string; onClick: () => void; icon: typeof Pause }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-8 items-center justify-center rounded-md bg-elevated text-fg-muted transition-colors hover:bg-line hover:text-fg"
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  )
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
  switch (state.phase) {
    case 'idle':
    case 'initializing':
      text = t.starting
      break
    case 'awaiting-move':
    case 'feedback':
      text = isLive ? `${t.yourMove(state.config.side)}${state.config.mode === 'learn' ? '' : ` · ${t.findMove}`}` : t.viewingHistory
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
    <div className="flex items-center gap-2 border-b border-line px-4 py-2">
      <p
        className={`min-w-0 flex-1 text-sm font-semibold ${state.phase === 'error' ? 'text-danger' : 'text-fg'}`}
        aria-live="polite"
        data-testid="training-status"
        data-phase={state.phase}
      >
        {text}
      </p>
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
