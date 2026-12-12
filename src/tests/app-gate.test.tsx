/** Public / auth / app shells and the members-only gate (landing batch L1). */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { preloadAppRoutes } from '@/app/routing/lazy-pages'
import { App } from '@/app/App'
import { loginRedirect } from '@/app/routing/redirects'
import { setCloudPortsForTests } from '@/cloud/cloud.runtime'
import { useLocaleStore } from '@/i18n'
import { en } from '@/i18n/messages.en'
import { resetAuthForTests, useAuthStore } from '@/stores/auth.store'
import { SAMPLE_GAME_PGN } from '@/games/sample-game'
import { gameFromPgn } from '@/games/game-import.service'
import { restoreCurrentGame, reviewStore } from '@/review/review.store'
import { chessStore } from '@/stores/chess.store'
import { FakeCloud } from './helpers/cloud'

// App routes are code-split; load them up front so pages render synchronously.
beforeAll(preloadAppRoutes)

function Where() {
  const location = useLocation()
  return <output data-testid="where">{location.pathname + location.search + location.hash}</output>
}

const where = () => screen.getByTestId('where').textContent

function mount(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <Where />
    </MemoryRouter>,
  )
}

async function renderAt(path: string) {
  const view = mount(path)
  await act(async () => {
    await useAuthStore.getState().start()
  })
  return view
}

const sidebar = () => screen.queryByRole('complementary', { name: en.sidebar.primary })

let cloud: FakeCloud

beforeEach(() => {
  localStorage.clear()
  useLocaleStore.setState({ locale: 'en' })
  cloud = new FakeCloud()
  cloud.addAccount('ana@example.test', 'password-1', { displayName: 'Ana' })
  setCloudPortsForTests(cloud.ports())
  resetAuthForTests()
})

afterEach(() => {
  setCloudPortsForTests(null)
  resetAuthForTests()
})

describe('signed-out visitor', () => {
  it('sees the public landing page at "/" without the app sidebar', async () => {
    await renderAt('/')
    expect(await screen.findByTestId('landing', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(sidebar()).toBeNull()
    expect(screen.getAllByRole('link', { name: en.landing.nav.signIn })[0]).toHaveAttribute('href', '/login')
    expect(screen.getAllByRole('link', { name: en.landing.nav.getStarted })[0]).toHaveAttribute('href', '/signup')
  })

  it('is sent to sign in from any app URL, keeping the full destination', async () => {
    await renderAt('/openings/italian-game/explore?line=a#moves')
    expect(where()).toBe(loginRedirect('/openings/italian-game/explore', '?line=a', '#moves'))
    expect(screen.getByRole('heading', { name: en.auth.loginTitle })).toBeInTheDocument()
    expect(sidebar()).toBeNull()
  })

  it('also cannot reach unknown URLs, the account page or settings', async () => {
    for (const path of ['/settings', '/account', '/nope']) {
      const view = await renderAt(path)
      expect(where()).toBe(`/login?next=${encodeURIComponent(path)}`)
      view.unmount()
    }
  })

  it('lands on the intended page after signing in', async () => {
    await renderAt('/progress')
    fireEvent.change(screen.getByLabelText(en.auth.email), { target: { value: 'ana@example.test' } })
    fireEvent.change(screen.getByLabelText(en.auth.password), { target: { value: 'password-1' } })
    fireEvent.click(screen.getByRole('button', { name: en.auth.signIn }))
    await waitFor(() => expect(where()).toBe('/progress'))
    expect(sidebar()).not.toBeNull()
  })

  it('sees neither the landing page nor the app while the session is being resolved', () => {
    mount('/')
    expect(useAuthStore.getState().status).toBe('loading')
    expect(screen.getByRole('status', { name: en.landing.gate.loading })).toBeInTheDocument()
    expect(screen.queryByTestId('landing')).toBeNull()
    expect(sidebar()).toBeNull()
  })
})

describe('public analysis pages', () => {
  it('open for a visitor in the landing look, without the sidebar', async () => {
    for (const path of ['/analysis', '/analysis/free', '/analysis/']) {
      const view = await renderAt(path)
      expect(where()).toBe(path)
      expect(screen.getByTestId('public-app')).toBeInTheDocument()
      expect(sidebar()).toBeNull()
      expect(screen.getAllByRole('link', { name: en.landing.nav.analysis })[0]).toHaveAttribute('aria-current', 'page')
      expect(screen.getAllByRole('link', { name: en.landing.nav.signIn })[0]).toHaveAttribute('href', `/login?next=${encodeURIComponent(path)}`)
      expect(screen.getAllByRole('link', { name: en.landing.nav.features })[0]).toHaveAttribute('href', '/#features')
      view.unmount()
    }
  })

  it('show a member the normal app', async () => {
    await renderAt('/analysis')
    await act(async () => {
      await useAuthStore.getState().signIn('ana@example.test', 'password-1')
    })
    expect(screen.queryByTestId('public-app')).toBeNull()
    expect(sidebar()).not.toBeNull()
    expect(screen.getByTestId('game-import')).toBeInTheDocument()
  })

  it('never show a visitor what a member had open before signing out', async () => {
    const game = gameFromPgn(SAMPLE_GAME_PGN)
    await renderAt('/settings')
    await act(async () => {
      await useAuthStore.getState().signIn('ana@example.test', 'password-1')
    })
    act(() => {
      reviewStore.getState().setUsername('ana-chess')
      void reviewStore.getState().openGame(game)
      chessStore.getState().tryMove('e2', 'e4')
    })
    const saved = sessionStorage.getItem('cot.review.current')
    expect(restoreCurrentGame()?.game.pgn).toBe(game.pgn)
    await act(async () => {
      await useAuthStore.getState().signOut()
    })
    expect(reviewStore.getState()).toMatchObject({ game: null, chess: null, username: '', games: [], searched: null })
    expect(chessStore.getState().snapshot.moves).toHaveLength(0)
    expect(restoreCurrentGame()).toBeNull()
    // Also when the session ended while the page was closed and only the tab's storage is left.
    sessionStorage.setItem('cot.review.current', saved as string)
    expect(restoreCurrentGame()).toBeNull()
    sessionStorage.clear()
  })
})

describe('signed-in member', () => {
  it('gets the personal dashboard at "/" and leaves the auth forms', async () => {
    await renderAt('/')
    await act(async () => {
      await useAuthStore.getState().signIn('ana@example.test', 'password-1')
    })
    expect(screen.queryByTestId('landing')).toBeNull()
    expect(sidebar()).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Chess Opening Trainer' })).toBeInTheDocument()
  })

  it('is redirected away from the sign-in page', async () => {
    await act(async () => {
      await useAuthStore.getState().start()
      await useAuthStore.getState().signIn('ana@example.test', 'password-1')
    })
    await renderAt('/login?next=%2Fopenings')
    expect(where()).toBe('/openings')
  })
})

describe('guest-only installation (no cloud configuration)', () => {
  it('opens the app directly, as before', async () => {
    setCloudPortsForTests(null)
    resetAuthForTests()
    await renderAt('/learn')
    expect(useAuthStore.getState().status).toBe('disabled')
    expect(where()).toBe('/learn')
    expect(sidebar()).not.toBeNull()
    expect(screen.queryByTestId('landing')).toBeNull()
  })
})
