/**
 * Training UI tests. Sessions run on the real Italian Game data with manual timers; moves are
 * sent through the chess store exactly like a board drop (react-chessboard drag-and-drop itself
 * is not exercised in jsdom, see ChessBoard.test.tsx).
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { badgeAnchor } from '@/components/board/board.mapping'
import { MoveClassificationOverlay } from '@/components/training/MoveClassificationOverlay'
import { MoveHistory } from '@/components/workspace/MoveHistory'
import { App } from '@/app/App'
import { TrainingScreen } from '@/features/training/TrainingSessionView'
import { mockBelowLg, touchSwipe } from './mobileMedia'
import type { SessionCallbacks } from '@/features/training/TrainingSessionView'
import { boardBadge, hidesBestMove, historyBadges } from '@/features/training/trainingView'
import { connectSession } from '@/features/training/useTrainingSession'
import { en } from '@/i18n/messages.en'
import { useLocaleStore } from '@/i18n'
import { sanToUci, parseUci } from '@/chess'
import { clearSessionResults, loadSessionResults } from '@/storage/session-results'
import { chessStore, createChessStore } from '@/stores/chess.store'
import type { ClassificationCallback, ClassificationJob, MoveClassifierPort } from '@/training/engine-classifier'
import type { EngineClassification } from '@/training/move-classification.types'
import type { TrainingConfig } from '@/training/training.types'
import { harness } from './helpers/training'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

const PIANISSIMO = { kind: 'variation', variationId: 'italian.giuoco-piano.pianissimo' } as const

/** Classifier whose results the test delivers by hand. */
class ManualClassifier implements MoveClassifierPort {
  readonly jobs: { job: ClassificationJob; onResult: ClassificationCallback }[] = []
  prefetches = 0
  cancelled = 0
  classify(job: ClassificationJob, onResult: ClassificationCallback): void {
    this.jobs.push({ job, onResult })
  }
  prefetch(): void {
    this.prefetches += 1
  }
  cancelAll(): void {
    this.cancelled += 1
  }
}

function classified(quality: 'best' | 'inaccuracy' | 'blunder', bestSan = 'c3', bestUci = 'c2c3'): EngineClassification {
  return {
    status: 'classified',
    quality,
    reason: null,
    evidence: {
      engineName: 'Stockfish 18',
      buildId: null,
      settings: { depth: 14, multiPv: 3 },
      baselineDepth: 14,
      playedDepth: 14,
      baseline: { kind: 'cp', cp: 40 },
      played: { kind: 'cp', cp: quality === 'best' ? 40 : quality === 'inaccuracy' ? -40 : -300 },
      bestMoveUci: bestUci,
      bestMoveSan: bestSan,
      bestLineSan: [bestSan, 'Nf6', 'd3'],
      playedLineSan: [],
      cpLoss: quality === 'best' ? 0 : quality === 'inaccuracy' ? 80 : 340,
      mateTransition: 'none',
      method: 'baseline-line',
    },
  }
}

const NO_CALLBACKS: SessionCallbacks = {
  onRetry: () => undefined,
  onReview: () => undefined,
  onPracticeVariation: null,
  onAnother: () => undefined,
  onAnalysis: () => undefined,
  onSetup: () => undefined,
}

/** Renders a running session with manual timers; `play` sends a SAN move through the board store. */
function renderSession(overrides: Partial<TrainingConfig> = {}, options: { classifier?: MoveClassifierPort; callbacks?: Partial<SessionCallbacks> } = {}) {
  const h = harness({ scope: PIANISSIMO, strategy: 'fixed', ...overrides }, { classifier: options.classifier })
  const store = createChessStore(h.session.chess, { moveHandler: (move) => h.session.attemptMove(move) })
  const unsubscribe = connectSession(h.session, store)
  h.session.start()
  const utils = render(
    <MemoryRouter>
      <TrainingScreen controller={{ session: h.session, store, wasSaved: () => false }} callbacks={{ ...NO_CALLBACKS, ...options.callbacks }} />
    </MemoryRouter>,
  )
  const play = (san: string): void => {
    const uci = sanToUci(h.session.chess.getSnapshot().fen, san)
    if (!uci.ok) throw new Error(san)
    const parsed = parseUci(uci.value)
    if (!parsed.ok) throw new Error(san)
    act(() => {
      store.getState().tryMove(parsed.value.from, parsed.value.to)
    })
  }
  const reply = (): void => act(() => h.reply())
  return { ...utils, h, store, play, reply, unsubscribe }
}

beforeEach(() => {
  useLocaleStore.setState({ locale: 'en' })
  clearSessionResults()
})

describe('badge placement', () => {
  it('anchors the badge at the top-right corner of the square and follows a flip', () => {
    expect(badgeAnchor('h8', 'w').top).toBeLessThan(badgeAnchor('h1', 'w').top)
    expect(badgeAnchor('h8', 'b').top).toBeGreaterThan(badgeAnchor('h1', 'b').top)
    const { rerender } = render(<MoveClassificationOverlay square="e4" orientation="w" kind="best" label="Best move" />)
    const anchor = (): HTMLElement => screen.getByTestId('classification-overlay').querySelector<HTMLElement>('[data-square="e4"]')!
    const white = badgeAnchor('e4', 'w')
    expect(anchor().style.left).toBe(`${white.left}%`)
    expect(anchor().style.top).toBe(`${white.top}%`)
    rerender(<MoveClassificationOverlay square="e4" orientation="b" kind="best" label="Best move" />)
    const black = badgeAnchor('e4', 'b')
    expect(anchor().style.left).toBe(`${black.left}%`)
    expect(black).not.toEqual(white)
  })

  it('never takes pointer events away from the board', () => {
    render(<MoveClassificationOverlay square="a1" orientation="w" kind="blunder" label="Blunder" />)
    expect(screen.getByTestId('classification-overlay')).toHaveClass('pointer-events-none')
    expect(screen.getByRole('img', { name: 'Blunder' })).toHaveAttribute('data-badge', 'blunder')
  })

  it('labels classified moves in the move history', () => {
    const played = harness({ scope: PIANISSIMO })
    played.session.start()
    played.play('e4')
    const snapshot = played.session.chess.getSnapshot()
    render(<MoveHistory moves={snapshot.moves} cursor={1} onSelect={() => undefined} badges={historyBadges(played.session.getState(), en)} />)
    expect(screen.getByRole('button', { name: 'White move 1: e4 — Book move' })).toBeInTheDocument()
  })
})

describe('training screen', () => {
  afterEach(() => vi.useRealTimers())

  it('accepts the repertoire move, lets the opponent reply and shows the book badge', () => {
    const { play, reply, h } = renderSession()
    expect(screen.getByTestId('training-status')).toHaveTextContent('Your move (White)')
    play('e4')
    expect(screen.getByTestId('training-feedback')).toHaveAttribute('data-feedback', 'correct')
    expect(screen.getByTestId('training-status')).toHaveAttribute('data-phase', 'opponent-thinking')
    reply()
    expect(h.sans()).toEqual(['e4', 'e5'])
    expect(screen.getByTestId('training-status')).toHaveAttribute('data-phase', 'awaiting-move')
    // The displayed move is the opponent's book reply.
    expect(within(screen.getByTestId('classification-overlay')).getByRole('img', { name: 'Book move' })).toBeInTheDocument()
  })

  it('keeps a rejected attempt off the timeline and shows it as an attempt', () => {
    const { play, h } = renderSession()
    play('a3')
    expect(h.sans()).toEqual([])
    expect(screen.getByTestId('training-feedback')).toHaveAttribute('data-feedback', 'outside-repertoire')
    expect(screen.getByText(/not a chess verdict/)).toBeInTheDocument()
    const overlay = screen.getByTestId('classification-overlay')
    expect(overlay.querySelector('[data-square="a3"]')).not.toBeNull()
    expect(within(overlay).getByRole('img', { name: /rejected attempt/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByTestId('training-status')).toHaveAttribute('data-phase', 'awaiting-move')
    expect(screen.queryByTestId('classification-overlay')).toBeNull()
  })

  it('reveals hints progressively and never shows the answer before it is asked for', () => {
    renderSession()
    expect(screen.queryByText(/Play e4/)).toBeNull()
    expect(screen.queryByTestId('recommended-move')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Hint 1/3' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hint 2/3' }))
    expect(within(screen.getByTestId('hint-list')).getByText(/Move your pawn/)).toBeInTheDocument()
    expect(screen.queryByText(/Play e4/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Hint 3/3' }))
    expect(within(screen.getByTestId('hint-list')).getByText(/From e2 to e4/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Hint/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Show the answer' }))
    expect(within(screen.getByTestId('hint-list')).getByText(/Play e4/)).toBeInTheDocument()
  })

  it('has no hint button in a drill, but keeps the reveal', () => {
    renderSession({ mode: 'drill', hintsEnabled: false })
    expect(screen.queryByRole('button', { name: /Hint/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Show the answer' })).toBeEnabled()
  })

  it('shows engine classification asynchronously and hides the best move until the position is solved', () => {
    const classifier = new ManualClassifier()
    const { play, h } = renderSession({ engineFeedback: true }, { classifier })
    play('a3')
    expect(screen.getByTestId('engine-verdict')).toHaveTextContent('Stockfish is analyzing this move')
    expect(within(screen.getByTestId('classification-overlay')).getByRole('img', { name: /Opening|Analyzing|Not classified/ })).toBeInTheDocument()
    const attempt = classifier.jobs[0]!
    act(() => attempt.onResult(classified('inaccuracy', 'e4', 'e2e4')))
    expect(screen.getByTestId('engine-verdict')).toHaveTextContent('Inaccuracy')
    expect(within(screen.getByTestId('engine-evidence')).getByText(/stays hidden/)).toBeInTheDocument()
    expect(screen.queryByText(/Engine's best move: e4/)).toBeNull()
    const state = h.session.getState()
    expect(hidesBestMove(state, state.attemptClassifications[state.rejected!.attemptId]!)).toBe(true)
    // A serious engine verdict outranks "outside the repertoire" on the board badge.
    expect(within(screen.getByTestId('classification-overlay')).getByRole('img', { name: /Inaccuracy/ })).toBeInTheDocument()
  })

  it('ignores a classification that arrives after the session was disposed', () => {
    const classifier = new ManualClassifier()
    const { play, h, unmount, unsubscribe } = renderSession({ engineFeedback: true }, { classifier })
    play('e4')
    const job = classifier.jobs[0]!
    unsubscribe()
    h.session.dispose()
    unmount()
    expect(classifier.cancelled).toBeGreaterThan(0)
    job.onResult(classified('best'))
    expect(h.session.getState().moves[0]?.engine.status).toBe('pending')
  })

  it('ends the session with a summary and real statistics', () => {
    const onAnalysis = vi.fn()
    const { play, reply } = renderSession({}, { callbacks: { onAnalysis } })
    play('e4')
    reply()
    play('a3')
    fireEvent.click(screen.getByRole('button', { name: 'Session menu' }))
    fireEvent.click(screen.getByRole('button', { name: 'End session' }))
    const summary = screen.getByTestId('session-summary')
    expect(within(summary).getByText('You ended the session.')).toBeInTheDocument()
    expect(within(summary).getByTestId('recall-accuracy')).toHaveTextContent('50%')
    expect(within(summary).getByRole('button', { name: 'Review 1 mistake' })).toBeEnabled()
    fireEvent.click(within(summary).getByRole('button', { name: 'Open in Analysis' }))
    expect(onAnalysis).toHaveBeenCalledWith(expect.stringContaining('1. e4 e5'))
  })

  it('after Train, the first suggestion is to learn the next line, with a way back to Learn', () => {
    renderSession({ mode: 'learn', hintsEnabled: true })
    fireEvent.click(screen.getByRole('button', { name: 'Session menu' }))
    fireEvent.click(screen.getByRole('button', { name: 'End session' }))
    const actions = within(screen.getByTestId('summary-actions'))
    const next = actions.getByTestId('summary-learn-next')
    expect(next).toHaveTextContent(/^Learn next: /)
    expect(next.getAttribute('href')).toMatch(/^\/openings\/italian-game\/explore\?variation=.+&line=.+/)
    // The primary action comes first; Train again and Back to Learn follow.
    expect(actions.getAllByRole('link')[0]).toBe(next)
    expect(actions.getByTestId('summary-back-to-learn')).toHaveTextContent('Back to Learn')
    expect(actions.getByRole('button', { name: 'Train again' })).toBeInTheDocument()
    expect(actions.getByRole('link', { name: /Back to opening overview/ })).toHaveAttribute('href', '/openings/italian-game')
  })

  it('after Practice, Practice again leads and the line can be reviewed in Learn', () => {
    renderSession({ mode: 'drill' })
    fireEvent.click(screen.getByRole('button', { name: 'Session menu' }))
    fireEvent.click(screen.getByRole('button', { name: 'End session' }))
    const actions = within(screen.getByTestId('summary-actions'))
    expect(actions.getByRole('button', { name: 'Practice again' })).toBeInTheDocument()
    expect(actions.queryByRole('button', { name: 'Train again' })).toBeNull()
  })

  it('Learn mode shows the recommended move with an arrow and can demonstrate it', () => {
    const { store, reply, h } = renderSession({ mode: 'learn', hintsEnabled: true })
    expect(screen.getByTestId('recommended-move')).toHaveTextContent('e4')
    expect(store.getState().annotations).toContainEqual({ kind: 'arrow', owner: 'hint', from: 'e2', to: 'e4', color: 'green' })
    fireEvent.click(screen.getByRole('button', { name: 'Show the move' }))
    expect(h.sans()).toEqual(['e4'])
    reply()
    expect(screen.getByTestId('recommended-move')).toHaveTextContent('Nf3')
    fireEvent.click(screen.getByRole('button', { name: 'Repeat this step' }))
    expect(h.sans()).toEqual([])
    expect(screen.getByTestId('recommended-move')).toHaveTextContent('e4')
  })

  it('Learn on a phone: navigation bar under the board, lesson progress, details collapsed', () => {
    const restore = mockBelowLg()
    try {
      const { reply, h } = renderSession({ mode: 'learn', hintsEnabled: true })
      expect(screen.getAllByRole('button', { name: 'Next move' })).toHaveLength(1)
      expect(within(screen.getByTestId('mobile-controls')).getByRole('group', { name: 'Move navigation' })).toBeInTheDocument()
      expect(screen.getByRole('progressbar', { name: 'Lesson progress' })).toBeInTheDocument()
      expect(screen.getByTestId('recommended-move')).toHaveTextContent('e4')
      for (const name of ['Move list', 'Session']) {
        expect(screen.getByRole('button', { name: new RegExp(name) })).toHaveAttribute('aria-expanded', 'false')
      }
      fireEvent.click(screen.getByRole('button', { name: 'Show the move' }))
      reply()
      expect(h.sans()).toEqual(['e4', 'e5'])
      expect(screen.getByTestId('current-move')).toHaveTextContent('e5')
      expect(screen.getByTestId('recommended-move')).toHaveTextContent('Nf3')
      // Back and forward through the bar; a swipe outside the board does the same.
      fireEvent.click(screen.getByRole('button', { name: 'Previous move' }))
      expect(screen.getByTestId('current-move')).toHaveTextContent('e4')
      act(() => touchSwipe(screen.getByTestId('training-status'), -120))
      expect(screen.getByTestId('current-move')).toHaveTextContent('e5')
    } finally {
      restore()
    }
  })

  it('board badge follows the history cursor', () => {
    const { play, reply, store, h } = renderSession()
    play('e4')
    reply()
    expect(boardBadge(h.session.getState(), 2, en)?.square).toBe('e5')
    act(() => store.getState().goTo(1))
    expect(screen.getByTestId('classification-overlay').querySelector('[data-square="e4"]')).not.toBeNull()
    act(() => store.getState().goTo(0))
    expect(screen.queryByTestId('classification-overlay')).toBeNull()
  })

  it('hides every badge when badges are switched off', () => {
    const { play } = renderSession({ showBadges: false })
    play('a3')
    expect(screen.queryByTestId('classification-overlay')).toBeNull()
  })
})

describe('training routes', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function LocationProbe() {
    const location = useLocation()
    return <span data-testid="location">{location.pathname + location.search}</span>
  }

  function renderRoute(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('starts practice from the setup form and runs opponent replies on a timer', () => {
    renderRoute('/practice?opening=italian-game&scope=variation:italian.giuoco-piano.pianissimo&engine=0')
    fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
    expect(screen.getByTestId('location')).toHaveTextContent('run=1')
    expect(screen.getByTestId('training-status')).toHaveTextContent('Your move (White)')
    expect(screen.getByTestId('training-scope')).toHaveTextContent('Giuoco Pianissimo')
  })

  it('opens a library variation directly in Learn mode', () => {
    renderRoute('/learn?opening=italian-game&scope=variation:italian.two-knights.fried-liver&run=1')
    expect(screen.getByRole('heading', { name: 'Train' })).toBeInTheDocument()
    expect(screen.getByTestId('recommended-move')).toHaveTextContent('e4')
  })

  it('shows the setup with the reason when the URL configuration is invalid', () => {
    renderRoute('/practice?opening=italian-game&scope=variation:does-not-exist&run=1')
    expect(screen.getByRole('alert')).toHaveTextContent('The selection contains no variation.')
    expect(screen.getByRole('button', { name: 'Start session' })).toBeDisabled()
  })

  it('handles an unknown opening id', () => {
    renderRoute('/practice?opening=nope&run=1')
    expect(screen.getByRole('alert')).toHaveTextContent('Unknown opening')
  })

  it('keeps session actions in one menu and shows the newest hint only', () => {
    renderRoute('/practice?opening=italian-game&scope=variation:italian.giuoco-piano.pianissimo&engine=0&run=1')
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument()
    const menu = screen.getByRole('button', { name: 'Session menu' })
    fireEvent.click(menu)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(menu)
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    expect(screen.getByTestId('training-status')).toHaveTextContent('Paused')
    // Resuming does not need the menu.
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }))
    expect(screen.getByTestId('training-status')).toHaveTextContent('Your move (White)')

    fireEvent.click(screen.getByRole('button', { name: 'Hint 1/3' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hint 2/3' }))
    expect(within(screen.getByTestId('hint-list')).getAllByRole('listitem')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Show the answer' }))
    expect(screen.getByTestId('hint-list')).toHaveTextContent(/Play e4\..*From e2 to e4/)
    expect(screen.queryByTestId('training-feedback')).not.toBeInTheDocument()
  })

  it('saves a finished practice session to local history', () => {
    renderRoute('/practice?opening=italian-game&scope=variation:italian.giuoco-piano.pianissimo&engine=0&length=1&run=1')
    fireEvent.click(screen.getByRole('button', { name: 'Session menu' }))
    fireEvent.click(screen.getByRole('button', { name: 'End session' }))
    expect(screen.getByTestId('session-summary')).toBeInTheDocument()
    expect(loadSessionResults()).toHaveLength(1)
    expect(screen.getByText('Saved to this browser.')).toBeInTheDocument()
  })

  it('opens the final position in the analysis board', () => {
    renderRoute('/practice?opening=italian-game&scope=variation:italian.giuoco-piano.pianissimo&engine=0&run=1')
    fireEvent.click(screen.getByRole('button', { name: 'Show the answer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Session menu' }))
    fireEvent.click(screen.getByRole('button', { name: 'End session' }))
    fireEvent.click(screen.getByRole('button', { name: 'Open in Analysis' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/analysis/free')
    expect(screen.getByRole('heading', { name: 'Analysis Board' })).toBeInTheDocument()
    chessStore.getState().newGame()
  })

  it('switches the whole training UI to Arabic', () => {
    useLocaleStore.setState({ locale: 'ar' })
    renderRoute('/practice?opening=italian-game&scope=variation:italian.giuoco-piano.pianissimo&engine=0&run=1')
    expect(screen.getByTestId('training-status')).toHaveTextContent('دورك')
    expect(screen.getByRole('button', { name: 'اكشف الإجابة' })).toBeInTheDocument()
  })
})
