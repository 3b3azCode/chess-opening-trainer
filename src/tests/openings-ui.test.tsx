import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { OpeningDetailPage } from '@/app/pages/OpeningDetailPage'
import { OpeningExplorerPage } from '@/app/pages/OpeningExplorerPage'
import { OpeningLibraryPage } from '@/app/pages/OpeningLibraryPage'
import { OpeningInfo } from '@/components/openings/OpeningInfo'
import { ChessService } from '@/chess'
import { getRepertoire } from '@/openings/repertoire.registry'
import { createChessStore } from '@/stores/chess.store'
import { useProgressStore } from '@/stores/progress.store'
import { resumeStore } from '@/stores/resume.store'
import { EMPTY_PROGRESS } from '@/progress/progress.types'

function renderRoutes(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/openings" element={<OpeningLibraryPage />} />
        <Route path="/openings/:openingId" element={<OpeningDetailPage />} />
        <Route path="/openings/:openingId/explore" element={<OpeningExplorerPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

const repertoire = getRepertoire('italian-game')!
const metrics = repertoire.coverage()

/** The Italian Game's card in the library (other openings have their own). */
function italianCard(): HTMLElement {
  return screen.getAllByTestId('opening-card').find((card) => within(card).queryByRole('heading', { name: 'Italian Game' }) !== null)!
}

describe('Opening Library', () => {
  it('groups the openings by the side the player trains: White first, then Black', () => {
    renderRoutes('/openings')
    const white = screen.getByTestId('library-side-w')
    const black = screen.getByTestId('library-side-b')
    expect(within(white).getByRole('heading', { level: 2, name: 'Openings for White' })).toBeInTheDocument()
    expect(within(black).getByRole('heading', { level: 2, name: 'Openings for Black' })).toBeInTheDocument()
    expect(within(white).getByRole('heading', { name: 'Italian Game' })).toBeInTheDocument()
    expect(within(black).getByRole('heading', { name: 'Caro-Kann Defense' })).toBeInTheDocument()
    expect(within(white).queryByRole('heading', { name: 'Caro-Kann Defense' })).toBeNull()
    expect(white.compareDocumentPosition(black) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(black).getByRole('heading', { name: 'Sicilian Defense: Najdorf Variation' })).toBeInTheDocument()
    expect(within(black).getByText(/You play the black pieces · 2 openings/)).toBeInTheDocument()
  })

  it('lists the Italian Game with metrics taken from the graph', () => {
    renderRoutes('/openings')
    const link = screen.getAllByRole('link', { name: /Italian Game/ }).find((item) => item.getAttribute('href') === '/openings/italian-game')!
    expect(link).toBeDefined()
    // The numbers live in the opening's card (the link wraps only the board and the title).
    const card = link.closest('li')!
    expect(within(card).getByText(String(metrics.lines))).toBeInTheDocument()
    expect(within(card).getByText(String(metrics.trapLines))).toBeInTheDocument()
  })

  it('offers Learn, Practice and mixed practice for the opening', () => {
    renderRoutes('/openings')
    expect(screen.getByRole('link', { name: 'Train Italian Game' })).toHaveAttribute('href', '/learn?opening=italian-game&scope=all&run=1')
    expect(screen.getByRole('link', { name: 'Practice Italian Game' })).toHaveAttribute('href', '/practice?opening=italian-game&scope=all&run=1')
    expect(within(italianCard()).getByRole('link', { name: /Mixed practice/ })).toHaveAttribute(
      'href',
      '/practice?opening=italian-game&scope=all&strategy=random&length=all&run=1',
    )
  })

  it('shows the Italian flag next to the opening name without changing its accessible name', () => {
    renderRoutes('/openings')
    const card = italianCard()
    const flag = within(card).getByTestId('flag-it')
    expect(flag).toHaveAttribute('title', 'Italy')
    expect(flag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(within(card).getByRole('heading', { name: 'Italian Game' })).toContainElement(flag)
  })

  it('shows a compact card: name, starting moves, counts and actions only, with an LTR board', () => {
    renderRoutes('/openings')
    const card = italianCard()
    expect(within(card).getByRole('heading', { name: 'Italian Game' })).toBeInTheDocument()
    expect(within(card).getByText(repertoire.opening.rootMoves)).toHaveAttribute('dir', 'ltr')
    expect(within(card).getByText(String(metrics.variations))).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Learn' })).toHaveAttribute('href', '/openings/italian-game')
    // Removed metadata: variation-family chips, ECO range, difficulty.
    expect(within(card).queryByText('Variation families')).not.toBeInTheDocument()
    expect(within(card).queryByText(/^ECO /)).not.toBeInTheDocument()
    for (const category of repertoire.opening.categories) {
      expect(within(card).queryByText(category.name)).not.toBeInTheDocument()
    }
    // The board preview never mirrors in RTL.
    expect(within(card).getByRole('img', { name: /Italian Game position/ })).toHaveAttribute('dir', 'ltr')
  })
})

describe('Opening detail page', () => {
  it('shows the hero, category tabs, variations, traps and sources', () => {
    renderRoutes('/openings/italian-game')
    expect(screen.getByRole('heading', { name: 'Italian Game', level: 1 })).toBeInTheDocument()
    const tabs = screen.getByRole('group', { name: 'Filter variations by category' })
    for (const label of ['All', 'Fundamentals', 'Positional', 'Classical', 'Aggressive', 'Gambits', 'Other replies']) {
      expect(within(tabs).getByRole('button', { name: new RegExp(label) })).toBeInTheDocument()
    }
    expect(within(tabs).getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Traps' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /lichess-org\/chess-openings/ })).toBeInTheDocument()
  })

  it('keeps long texts in a collapsed About section that expands on demand', () => {
    renderRoutes('/openings/italian-game')
    const toggle = screen.getByRole('button', { name: /About this opening/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)).toHaveAttribute('inert')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('heading', { name: /Goals/ })).toBeInTheDocument()
  })

  it('shows top-level variations first and reveals nested ones only when the parent is opened', () => {
    renderRoutes('/openings/italian-game')
    const card = (id: string) => document.getElementById(`var-card-${id}`)
    for (const variation of repertoire.getRootVariations()) expect(card(variation.id)).not.toBeNull()
    expect(card('italian.two-knights.knight-attack')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show sub-variations of Two Knights Defense' }))
    expect(card('italian.two-knights.knight-attack')).not.toBeNull()
    expect(card('italian.two-knights.fried-liver')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show sub-variations of Knight Attack: 4.Ng5' }))
    expect(card('italian.two-knights.fried-liver')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Hide sub-variations of Two Knights Defense' }))
    expect(card('italian.two-knights.knight-attack')).toBeNull()
  })

  it('filters by category and offers practice for the selected group', () => {
    renderRoutes('/openings/italian-game')
    fireEvent.click(screen.getByRole('button', { name: /Gambits/ }))
    expect(screen.getByRole('button', { name: /Gambits/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByRole('link', { name: /^Evans Gambit/ })[0]).toHaveAttribute('href', '/openings/italian-game/explore?variation=italian.giuoco-piano.evans')
    expect(document.getElementById('var-card-italian.giuoco-piano')).toBeNull()
    expect(screen.getByRole('link', { name: 'Practice the Gambits group' })).toHaveAttribute('href', '/practice?opening=italian-game&scope=category%3Agambits&run=1')
  })

  it('reaches every variation as an LTR board card with Learn and Practice', () => {
    renderRoutes('/openings/italian-game')
    // Open every parent until nothing is left to open.
    for (let guard = 0; guard < 10; guard += 1) {
      const closed = screen.queryAllByRole('button', { name: /^Show sub-variations of / })
      if (closed.length === 0) break
      closed.forEach((button) => fireEvent.click(button))
    }
    for (const variation of repertoire.getVariations()) {
      const card = document.getElementById(`var-card-${variation.id}`)!
      expect(card).not.toBeNull()
      expect(within(card).getByRole('img', { name: `${variation.name} position` })).toHaveAttribute('dir', 'ltr')
      expect(within(card).getByRole('link', { name: `Train ${variation.name}` })).toBeInTheDocument()
      expect(within(card).getByRole('link', { name: `Practice ${variation.name}` })).toBeInTheDocument()
    }
  })

  it('redirects unknown openings to the library', () => {
    renderRoutes('/openings/does-not-exist')
    expect(screen.getByRole('heading', { name: 'Opening Library' })).toBeInTheDocument()
  })
})

describe('Variation explorer', () => {
  it('loads a line read-only, starting at the variation and showing notes', () => {
    renderRoutes('/openings/italian-game/explore?variation=italian.two-knights.fried-liver')
    expect(screen.getByRole('heading', { name: 'Fried Liver Attack', level: 1 })).toBeInTheDocument()
    expect(screen.getByTestId('chess-board')).toHaveAttribute('data-interactive', 'false')
    // The Fried Liver starts after 6.Nxf7 (ply 11).
    const current = screen.getByRole('region', { name: 'Current move' })
    expect(within(current).getByText('6.Nxf7')).toBeInTheDocument()
    expect(within(current).getByText(/forking the queen and rook/)).toBeInTheDocument()
  })

  it('records the Learn stage once the line is read to its end, and shows it in the stepper', () => {
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
    renderRoutes('/openings/italian-game/explore?variation=italian.two-knights.fried-liver')
    const stepper = screen.getByTestId('stage-stepper')
    expect(stepper.querySelector('[data-stage="learn"]')).not.toHaveAttribute('data-done')
    expect(useProgressStore.getState().progress.explored).toEqual({})
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    expect(Object.keys(useProgressStore.getState().progress.explored)).toHaveLength(1)
    expect(screen.getByTestId('stage-stepper').querySelector('[data-stage="learn"]')).toHaveAttribute('data-done', 'true')
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
  })

  it('shows the endpoint and the recorded engine check at the end of the line', () => {
    renderRoutes('/openings/italian-game/explore?variation=italian.two-knights.fried-liver')
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    expect(screen.getByTestId('line-endpoint')).toHaveTextContent('Piece for attack')
    const check = screen.getByTestId('engine-check')
    expect(check).toHaveTextContent(/depth 20/i)
    expect(check).toHaveTextContent('Stockfish')
  })

  it('switches line through a covered continuation', () => {
    renderRoutes('/openings/italian-game/explore?variation=italian.two-knights.fried-liver')
    for (let i = 0; i < 5; i += 1) fireEvent.click(screen.getByRole('button', { name: 'Next move' }))
    fireEvent.click(screen.getByRole('button', { name: /Other moves here/ }))
    const continuations = screen.getByRole('region', { name: 'Next moves' })
    fireEvent.click(within(continuations).getByRole('button', { name: /^a3/ }))
    const current = screen.getByRole('region', { name: 'Current move' })
    expect(within(current).getByText('9.a3')).toBeInTheDocument()
    expect(within(current).getByText('Mistake')).toBeInTheDocument()
  })
})

const classical = '/openings/italian-game/explore?variation=italian.giuoco-piano.classical&line=gp.classical.main'

describe('Variation explorer: one line in focus', () => {
  
  it('picks the variation and the line from two dependent dropdowns, with real progress', () => {
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
    renderRoutes(classical)
    const variationSelect = screen.getByTestId('variation-select')
    const lineSelect = screen.getByTestId('line-select')
    expect(variationSelect).toHaveTextContent('Classical')
    expect(lineSelect).toHaveTextContent('Main line: 7.Bd2 Bxd2+ 8.Nbxd2 d5')
    const own = repertoire.getLines('italian.giuoco-piano.classical')
    expect(screen.getByTestId('explorer-line-progress')).toHaveTextContent(new RegExp(`Line 1 of ${own.length}\\s*·\\s*0 of ${own.length} lines learned`))
    expect(screen.getByRole('button', { name: /Details/ })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByTestId('line-next-actions')).toBeNull()

    // The line list holds only this variation's lines, each with its stage status.
    fireEvent.click(lineSelect)
    const options = within(screen.getByRole('listbox', { name: 'Line' })).getAllByRole('option')
    expect(options).toHaveLength(own.length)
    expect(options[0]).toHaveTextContent('Learn: not yet, Train: not yet, Practice: not yet')
    fireEvent.click(options[1]!)
    expect(screen.getByTestId('line-select')).toHaveTextContent(own[1]!.name)
    expect(screen.getByTestId('explorer-line-progress')).toHaveTextContent(`Line 2 of ${own.length}`)

    // The variation list holds every variation, nested ones indented under their parent.
    fireEvent.click(screen.getByTestId('variation-select'))
    const variations = within(screen.getByRole('listbox', { name: 'Variation' })).getAllByRole('option')
    expect(variations).toHaveLength(repertoire.getVariations().length)
    fireEvent.click(variations.find((option) => /^Giuoco Pianissimo/.test(option.textContent ?? ''))!)
    expect(screen.getByTestId('variation-select')).toHaveTextContent('Giuoco Pianissimo')
    expect(screen.getByRole('heading', { name: 'Giuoco Pianissimo', level: 1 })).toBeInTheDocument()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('hides the line dropdown when the variation has a single line, and counts what was learned', () => {
    const single = repertoire.getVariations().find((item) => repertoire.getLines(item.id).length === 1)!
    const only = repertoire.getLines(single.id)[0]!
    useProgressStore.setState({ progress: { ...EMPTY_PROGRESS, explored: { [`italian-game|${only.id}`]: 1 } } })
    renderRoutes(`/openings/italian-game/explore?variation=${single.id}`)
    expect(screen.queryByTestId('line-select')).toBeNull()
    expect(screen.getByTestId('explorer-line-progress')).toHaveTextContent('1 of 1 line learned')
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
  })

  it('offers training, the next line and the next variation at the end of the line', () => {
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
    renderRoutes(classical)
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    const actions = screen.getByRole('group', { name: 'What next?' })
    expect(within(actions).getByRole('link', { name: /Train this line/ })).toHaveAttribute(
      'href',
      '/learn?opening=italian-game&scope=variation%3Aitalian.giuoco-piano.classical&line=gp.classical.main&run=1',
    )

    // Next line: the following line of the same list, opened at the variation's first move.
    const lines = repertoire.getLines('italian.giuoco-piano.classical')
    expect(within(actions).getByTestId('back-to-overview')).toHaveAttribute('href', '/openings/italian-game')
    fireEvent.click(within(actions).getByRole('button', { name: /Learn next line/ }))
    expect(screen.getByTestId('line-select')).toHaveTextContent(lines[1]!.name)
    expect(screen.queryByTestId('line-next-actions')).toBeNull()

    // Next variation: the following one in the variation tree.
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    fireEvent.click(within(screen.getByRole('group', { name: 'What next?' })).getByRole('button', { name: /Next variation/ }))
    expect(screen.getByRole('heading', { name: 'Giuoco Pianissimo', level: 1 })).toBeInTheDocument()
  })
})

describe('Learn next line: the next line not learned yet', () => {
  it('skips lines already learned and wraps to the start of the variation', () => {
    const own = repertoire.getLines('italian.giuoco-piano.classical')
    const key = (id: string) => `italian-game|${id}`
    // Lines 2 and 3 are learned: from line 1 the next to learn is line 4.
    useProgressStore.setState({ progress: { ...EMPTY_PROGRESS, explored: { [key(own[1]!.id)]: 1, [key(own[2]!.id)]: 1 } } })
    renderRoutes(classical)
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    fireEvent.click(within(screen.getByRole('group', { name: 'What next?' })).getByRole('button', { name: /Learn next line/ }))
    expect(screen.getByTestId('line-select')).toHaveTextContent(own[3]!.name)
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
  })
})

describe('Completion cards in Learn', () => {
  const own = () => repertoire.getLines('italian.giuoco-piano.classical')
  const key = (id: string) => `italian-game|${id}`

  it('ends a line with the green line card, its stages and the next line to learn', () => {
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
    renderRoutes(classical)
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    const card = screen.getByTestId('line-complete')
    expect(card).toHaveAttribute('data-stage', 'learn')
    expect(within(card).getByText('Line learned')).toBeInTheDocument()
    expect(card.querySelector('[data-stage="learn"]')).toHaveAttribute('data-done', 'true')
    expect(card.querySelector('[data-stage="train"]')).not.toHaveAttribute('data-done')
    expect(within(card).getByTestId('line-complete-next')).toHaveTextContent(`Next: ${own()[1]!.name}`)
    // Not every line is learned: no variation card.
    expect(screen.queryByTestId('variation-complete')).toBeNull()
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
  })

  it('shows the gold variation card only once every line of the variation is learned', () => {
    const others = Object.fromEntries(own().slice(1).map((line) => [key(line.id), 1]))
    useProgressStore.setState({ progress: { ...EMPTY_PROGRESS, explored: others, learned: { [key(own()[2]!.id)]: 1 } } })
    renderRoutes(classical)
    expect(screen.queryByTestId('variation-complete')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    const card = screen.getByTestId('variation-complete')
    const total = own().length
    expect(within(card).getByText('Variation complete')).toBeInTheDocument()
    expect(card.querySelector('li[data-stage="learn"]')).toHaveTextContent(`${total}/${total}`)
    expect(card.querySelector('li[data-stage="train"]')).toHaveTextContent(`1/${total}`)
    expect(within(card).getByTestId('practice-variation').getAttribute('href')).toMatch(/^\/practice\?.*scope=variation%3Aitalian\.giuoco-piano\.classical/)
    fireEvent.click(within(card).getByTestId('learn-next-variation'))
    expect(screen.getByRole('heading', { name: 'Giuoco Pianissimo', level: 1 })).toBeInTheDocument()
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
  })
})

describe('Opening page: real per-user progress on the variation cards', () => {
  const cardOf = (name: string): HTMLElement =>
    screen.getAllByTestId('variation-card').find((card) => within(card).queryByRole('heading', { name }) !== null)!

  it('shows untouched, partial and completed variations, and updates at once when progress changes', () => {
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
    resumeStore.setState({ points: {} })
    renderRoutes('/openings/italian-game')
    const card = cardOf('Giuoco Piano')
    expect(card).toHaveAttribute('data-progress', 'untouched')
    expect(within(card).queryByTestId('variation-progress')).toBeNull()
    expect(screen.getByTestId('opening-progress')).toHaveTextContent('Not started yet')

    // Learning one line here (no refresh): partial, with a percentage and the Learn icon in progress.
    const lines = repertoire.getLines('italian.giuoco-piano', { includeDescendants: true })
    act(() => useProgressStore.setState({ progress: { ...EMPTY_PROGRESS, explored: { [`italian-game|${lines[0]!.id}`]: 1 } } }))
    expect(cardOf('Giuoco Piano')).toHaveAttribute('data-progress', 'partial')
    expect(within(cardOf('Giuoco Piano')).getByTestId('stage-progress-value')).not.toHaveTextContent(/^0%$/)
    expect(within(cardOf('Giuoco Piano')).getByTestId('stage-icons').querySelector('[data-stage="learn"]')).toHaveAttribute('data-state', 'partial')

    // Every line learned, trained and practised: completed, with the green check.
    const all = Object.fromEntries(lines.map((line) => [`italian-game|${line.id}`, 1]))
    const completions = Object.fromEntries(lines.map((line) => [`italian-game|${line.id}`, { completions: 1, lastCompletedAt: 1 }]))
    act(() => useProgressStore.setState({ progress: { ...EMPTY_PROGRESS, explored: all, learned: all, lines: completions } }))
    expect(cardOf('Giuoco Piano')).toHaveAttribute('data-progress', 'done')
    expect(within(cardOf('Giuoco Piano')).getByTestId('variation-badge')).toHaveTextContent('Completed')
    expect(screen.getByTestId('opening-progress')).toHaveAttribute('data-progress', 'partial')
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
  })

  it('highlights the last studied variation and resumes the exact line and move', () => {
    useProgressStore.setState({ progress: EMPTY_PROGRESS })
    resumeStore.setState({ points: { 'italian-game': { variationId: 'italian.giuoco-piano.pianissimo', lineId: 'pian.main', stage: 'learn', ply: 9, at: 1 } } })
    renderRoutes('/openings/italian-game')
    // Nested under Giuoco Piano: the parent starts opened, so the last studied card is visible.
    const card = cardOf('Giuoco Pianissimo')
    expect(card).toHaveAttribute('data-active', 'true')
    expect(within(card).getByTestId('resume')).toHaveAttribute('href', '/openings/italian-game/explore?variation=italian.giuoco-piano.pianissimo&line=pian.main&ply=9')
    expect(within(screen.getByTestId('opening-resume')).getByTestId('resume')).toHaveAttribute('href', '/openings/italian-game/explore?variation=italian.giuoco-piano.pianissimo&line=pian.main&ply=9')
    expect(screen.getAllByTestId('variation-card').filter((item) => item.hasAttribute('data-active'))).toHaveLength(1)
    resumeStore.setState({ points: {} })
  })
})

describe('OpeningInfo (practice board)', () => {
  it('follows moves, navigation and imports', async () => {
    const store = createChessStore(new ChessService())
    render(
      <MemoryRouter>
        <OpeningInfo store={store} />
      </MemoryRouter>,
    )
    const info = screen.getByTestId('opening-info')
    await waitFor(() => expect(info).not.toHaveTextContent('Loading opening names'))
    expect(info).toHaveTextContent('Can lead to the Italian Game repertoire')

    act(() => {
      store.getState().loadPgn('1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 *')
    })
    expect(info).toHaveTextContent('Italian Game: Two Knights Defense, Knight Attack')
    expect(info).toHaveTextContent('In the Italian Game repertoire: Knight Attack: 4.Ng5')

    act(() => store.getState().goTo(5))
    expect(info).toHaveTextContent('Italian Game · C50')
    expect(info).toHaveTextContent('Italian Game Fundamentals')

    act(() => {
      store.getState().loadPgn('1. d4 d5 *')
    })
    expect(info).toHaveTextContent('Not covered by the opening repertoires')
  })
})

describe('topLevelFor', () => {
  it('starts each category at its highest variation in that category', async () => {
    const { topLevelFor } = await import('@/components/openings/opening-view.utils')
    const ids = (filter: string) => topLevelFor(repertoire, filter).map((variation) => variation.id)
    expect(ids('all')).toEqual(repertoire.getRootVariations().map((variation) => variation.id))
    expect(ids('positional')).toEqual(['italian.giuoco-piano.pianissimo', 'italian.two-knights'])
    expect(ids('aggressive')).toEqual(['italian.two-knights.knight-attack'])
  })
})
