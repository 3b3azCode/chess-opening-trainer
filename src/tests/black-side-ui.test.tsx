/** The explorer and the Learn page with an opening played as Black (test data registered through a mock). */
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { App } from '@/app/App'
import { OpeningExplorerPage } from '@/app/pages/OpeningExplorerPage'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
vi.mock('@/openings/repertoire.registry', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/openings/repertoire.registry')>()
  const { buildRepertoireGraph } = await import('@/openings/repertoire.graph')
  const { RepertoireService } = await import('@/openings/repertoire.service')
  const { blackTestOpening } = await import('./helpers/black-opening')
  const service = new RepertoireService(buildRepertoireGraph(blackTestOpening).graph!)
  return {
    ...original,
    listOpenings: () => [...original.listOpenings(), blackTestOpening],
    getOpeningDefinition: (id: string) => (id === blackTestOpening.id ? blackTestOpening : original.getOpeningDefinition(id)),
    getRepertoire: (id: string) => (id === blackTestOpening.id ? service : original.getRepertoire(id)),
  }
})

/** The square drawn in the board's top-left corner: a8 from White's side, h1 from Black's. */
function topLeftSquare(): string | null {
  return document.querySelector('[data-testid="chess-board"] [data-square]')?.getAttribute('data-square') ?? null
}

describe('explorer of a Black opening', () => {
  it('shows the board from Black\'s side and links Learn without asking for White', () => {
    render(
      <MemoryRouter initialEntries={['/openings/test-black/explore?variation=test-black.advance&line=tb.advance']}>
        <Routes>
          <Route path="/openings/:openingId/explore" element={<OpeningExplorerPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(topLeftSquare()).toBe('h1')
    fireEvent.click(screen.getByRole('button', { name: 'Last move' }))
    const actions = screen.getByRole('group', { name: 'What next?' })
    expect(within(actions).getByRole('link', { name: /Train this line/ })).toHaveAttribute(
      'href',
      '/learn?opening=test-black&scope=variation%3Atest-black.advance&line=tb.advance&run=1',
    )
  })
})

describe('Learn with a Black opening', () => {
  beforeAll(preloadAppRoutes)
  afterEach(() => vi.useRealTimers())

  it('opens from a link without a side: White moves first, then it is Black\'s turn', () => {
    vi.useFakeTimers()
    render(
      <MemoryRouter initialEntries={['/learn?opening=test-black&scope=variation%3Atest-black.advance&line=tb.advance&run=1']}>
        <App />
      </MemoryRouter>,
    )
    expect(screen.queryByText('Only the prepared side can be trained for this opening.')).toBeNull()
    expect(topLeftSquare()).toBe('h1')
    act(() => vi.advanceTimersByTime(3000))
    expect(screen.getByTestId('recommended-move')).toHaveTextContent('c6')
  })
})
